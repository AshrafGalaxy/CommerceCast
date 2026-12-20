'use client';

import { useState, useMemo, useRef } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { DateRangePicker } from '@/components/ui/date-range-picker';
import { format, startOfMonth, endOfMonth, subDays } from 'date-fns';
import { useToast } from '@/hooks/use-toast';
import useLocalStorage from '@/hooks/use-local-storage';
import { ReportTemplate } from '@/components/reports/ReportTemplate';
import { ExportActions } from '@/components/reports/ExportActions';
import { generateReportData, ReportSection } from '@/utils/report-engine';
import { parseCommerceCsv } from '@/lib/csv-parser';
import { computeDatasetKey, isForecastValidForDataset, type StoredForecastPayload } from '@/lib/dataset-fingerprint';
import { useCurrency } from '@/contexts/currency-context';
import { DatasetEmptyState, buildDemoSalesStorage } from '@/components/dataset-empty-state';
import { FileText, Loader2 } from 'lucide-react';
import { toPng } from 'html-to-image';
import jsPDF from 'jspdf';

import { DateRange } from 'react-day-picker';

const parseYmdLocal = (ymd: string): Date => {
  const [y, m, d] = ymd.split('-').map(Number);
  if (!y || !m || !d) return new Date(ymd);
  return new Date(y, m - 1, d);
};

export default function ReportsPage() {
  const { toast } = useToast();
  const { currency } = useCurrency();
  const [salesStorage, setSalesStorage] = useLocalStorage<{ currentData: string; history: unknown[] }>('sales-data', { currentData: '', history: [] });
  // Inventory is stored as 'inventory-data' which is an array of items
  const [inventoryStorage] = useLocalStorage<Record<string, unknown>[]>('inventory-data', []);
  const [forecastStorage] = useLocalStorage<StoredForecastPayload & { forecastData: string }>('forecast-data', { forecastData: '' });
  const [pastPromotions] = useLocalStorage<{ revenue_lift?: number; projected_revenue?: number; status?: string }[]>('past-promotions', []);

  // --- State ---
  const [rangeState, setRangeState] = useState<{ datasetKey: string; range?: DateRange }>({
    datasetKey: '',
  });

  const [sections, setSections] = useState<Record<ReportSection, boolean>>({
    executive_summary: true,
    sales: true,
    inventory: true,
    promotions: false,
    comparison: false,
    forecast: false
  });

  const [isGenerating, setIsGenerating] = useState(false);
  const reportRef = useRef<HTMLDivElement>(null);

  const parsedSales = useMemo(
    () =>
      salesStorage.currentData
        ? parseCommerceCsv(salesStorage.currentData).rows.map((row) => ({
            ...row,
            revenue: row.revenue ?? 0,
            sales: row.sales ?? 0,
          }))
        : [],
    [salesStorage.currentData]
  );

  const activeDatasetKey = useMemo(() => computeDatasetKey(parsedSales), [parsedSales]);

  const defaultDateRange = useMemo<DateRange>(() => {
    if (parsedSales.length === 0) {
      return { from: startOfMonth(new Date()), to: endOfMonth(new Date()) };
    }
    let minStr = parsedSales[0].date;
    let maxStr = parsedSales[0].date;
    for (const r of parsedSales) {
      if (r.date < minStr) minStr = r.date;
      if (r.date > maxStr) maxStr = r.date;
    }
    const minDate = parseYmdLocal(minStr);
    const maxDate = parseYmdLocal(maxStr);
    const start30 = subDays(maxDate, 29);
    return {
      from: start30 < minDate ? minDate : start30,
      to: maxDate,
    };
  }, [parsedSales]);

  const dateRange =
    (rangeState.datasetKey === activeDatasetKey ? rangeState.range : undefined) ?? defaultDateRange;
  const setDateRangeOverride = (range: DateRange | undefined) =>
    setRangeState({ datasetKey: activeDatasetKey, range });

  const handleLoadDemoDataset = () => {
    const { currentData, history, recordCount } = buildDemoSalesStorage(
      (salesStorage?.history || []) as Array<{ fileName: string; uploadDate: string; size: number; recordCount: number; data: string }>
    );
    setSalesStorage({ currentData, history });
    window.dispatchEvent(new Event('commercecast:data-updated'));
    toast({
      title: 'Demo Dataset Loaded',
      description: `Loaded ${recordCount} records for report generation (${format(new Date(), 'MMM d')}).`,
    });
  };

  // --- Data Processing ---
  const reportData = useMemo(() => {
    if (!dateRange?.from || !dateRange?.to) return {};

    const sales = parsedSales;

    const inventory = (() => {
      if (Array.isArray(inventoryStorage) && inventoryStorage.length > 0) {
        return inventoryStorage;
      }
      const byProduct = new Map<string, { product_id: string; stock_level: number; reorder_point: number; unit_cost: number }>();
      for (const row of sales) {
        const pid = String(row.product_id || '').trim();
        if (!pid) continue;
        const stock = Number(row.stock_level ?? 0);
        const reorder = Number(row.reorder_point ?? 20);
        const unitCost = Number(row.unit_cost ?? (row.sales && row.revenue ? row.revenue / row.sales : 0));
        byProduct.set(pid, { product_id: pid, stock_level: stock, reorder_point: reorder, unit_cost: unitCost });
      }
      return Array.from(byProduct.values());
    })();

    // Parse Forecast Data only when valid for active dataset and aggregate scope
    let forecastRaw: Record<string, unknown>[] = [];
    if (
      forecastStorage.forecastData &&
      isForecastValidForDataset(forecastStorage, activeDatasetKey, { requireAggregate: true })
    ) {
      try {
        const parsedJson = JSON.parse(forecastStorage.forecastData);
        if (Array.isArray(parsedJson)) {
          forecastRaw = parsedJson;
        }
      } catch {
        forecastRaw = parseCommerceCsv(forecastStorage.forecastData).rows as Record<string, unknown>[];
      }
    }
    const forecast = forecastRaw.map((row) => ({
      ...row,
      yhat: Number(row.yhat ?? row.predicted_sales ?? row.sales ?? 0),
    }));

    // Map Promotions Data without treating percentage lift as currency revenue
    const promotions = pastPromotions.map(p => ({
      ...p,
      lift: p.revenue_lift || 0,
      revenue: typeof p.projected_revenue === 'number' && Number.isFinite(p.projected_revenue)
        ? p.projected_revenue
        : 0,
    }));

    return generateReportData(
      sales,
      inventory,
      promotions,
      forecast,
      {
        sections,
        dateRange: { from: dateRange.from, to: dateRange.to },
        title: 'CommerceCast Executive Report',
        currency,
      }
    );
  }, [parsedSales, inventoryStorage, forecastStorage, activeDatasetKey, pastPromotions, sections, dateRange, currency]);

  // --- Handlers ---
  const toggleSection = (section: ReportSection) => {
    setSections(prev => ({ ...prev, [section]: !prev[section] }));
  };

  const handleDownloadPDF = async () => {
    if (!reportRef.current) return;
    setIsGenerating(true);

    try {
      // Wait for render
      await new Promise(resolve => setTimeout(resolve, 500));

      const imgData = await toPng(reportRef.current, {
        pixelRatio: 2,
        cacheBust: true,
        backgroundColor: '#ffffff',
      });
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4'
      });

      const imgProps = pdf.getImageProperties(imgData);
      const imgWidth = 210;
      const pageHeight = 297;
      const imgHeight = (imgProps.height * imgWidth) / imgProps.width;
      let heightLeft = imgHeight;
      let position = 0;

      pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;

      while (heightLeft >= 0) {
        position = heightLeft - imgHeight;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
        heightLeft -= pageHeight;
      }

      pdf.save('CommerceCast_Report.pdf');
      toast({ title: 'Report Downloaded', description: 'Your executive PDF report has been saved.' });
    } catch (error) {
      console.error('PDF Generation Error:', error);
      toast({ variant: 'destructive', title: 'PDF Export Failed', description: 'Unable to generate the PDF right now. Please try again.' });
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Reports &amp; Export Hub</h1>
        <p className="text-sm text-muted-foreground">Generate executive PDF reports and export structured workspace data.</p>
      </div>

      {parsedSales.length === 0 ? (
        <DatasetEmptyState
          title="No report data yet"
          description="Upload your sales dataset in Data Sources or load the demo dataset to generate executive reports."
          onLoadDemo={handleLoadDemoDataset}
        />
      ) : (
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Configuration Panel */}
        <div className="lg:col-span-1 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Report Builder</CardTitle>
              <CardDescription>Select sections to include</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Date Range */}
              <div className="space-y-2">
                <Label>Report Period</Label>
                <DateRangePicker date={dateRange} setDate={setDateRangeOverride} />
              </div>

              {/* Sections */}
              <div className="space-y-4">
                <Label>Content Sections</Label>
                <div className="space-y-2">
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="exec"
                      checked={sections.executive_summary}
                      onCheckedChange={() => toggleSection('executive_summary')}
                    />
                    <Label htmlFor="exec">Executive Summary (AI)</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="sales"
                      checked={sections.sales}
                      onCheckedChange={() => toggleSection('sales')}
                    />
                    <Label htmlFor="sales">Sales Performance</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="inv"
                      checked={sections.inventory}
                      onCheckedChange={() => toggleSection('inventory')}
                    />
                    <Label htmlFor="inv">Inventory Health</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="promo"
                      checked={sections.promotions}
                      onCheckedChange={() => toggleSection('promotions')}
                    />
                    <Label htmlFor="promo">Promotions Analysis</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="comp"
                      checked={sections.comparison}
                      onCheckedChange={() => toggleSection('comparison')}
                    />
                    <Label htmlFor="comp">Comparison Insights</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="forecast"
                      checked={sections.forecast}
                      onCheckedChange={() => toggleSection('forecast')}
                    />
                    <Label htmlFor="forecast">Forecast Outlook</Label>
                  </div>
                </div>
              </div>

              <Button className="w-full" onClick={handleDownloadPDF} disabled={isGenerating}>
                {isGenerating ? <Loader2 className=" h-4 w-4 animate-spin" /> : <FileText className=" h-4 w-4" />}
                {isGenerating ? 'Generating PDF...' : 'Download PDF Report'}
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Data Export</CardTitle>
              <CardDescription>Download raw data for analysis</CardDescription>
            </CardHeader>
            <CardContent>
              <ExportActions data={reportData} />
            </CardContent>
          </Card>
        </div>

        {/* Live Preview (Scaled Down) */}
        <div className="lg:col-span-2 bg-slate-100 p-8 rounded-md overflow-auto max-h-[800px] border shadow-inner">
          <div className="mb-4 flex justify-between items-center">
            <h3 className="font-semibold text-slate-500">Live Preview (A4 Layout)</h3>
            <span className="text-xs text-slate-400">This is exactly how your PDF will look</span>
          </div>

          {/* The actual report template is rendered here. 
                        We use a transform to scale it down slightly for preview if needed, 
                        but for PDF generation we capture this exact element. 
                    */}
          <div className="origin-top transform scale-90">
            <ReportTemplate
              ref={reportRef}
              data={reportData}
              config={{
                sections,
                dateRange: {
                  from: dateRange?.from ?? startOfMonth(new Date()),
                  to: dateRange?.to ?? endOfMonth(new Date()),
                },
                title: 'CommerceCast Executive Report',
                currency,
              }}
            />
          </div>
        </div>
      </div>
      )}
    </div>
  );
}
