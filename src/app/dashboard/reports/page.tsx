'use client';

import { useState, useMemo, useRef, useEffect } from 'react';
import Link from 'next/link';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { DateRangePicker, type DateRangePreset } from '@/components/ui/date-range-picker';
import { format, startOfMonth, endOfMonth, subDays } from 'date-fns';
import { useToast } from '@/hooks/use-toast';
import useLocalStorage from '@/hooks/use-local-storage';
import { ReportTemplate } from '@/components/reports/ReportTemplate';
import { ExportActions } from '@/components/reports/ExportActions';
import { generateReportData, ReportSection, type ReportDetailLevel } from '@/utils/report-engine';
import { parseCommerceCsv } from '@/lib/csv-parser';
import { computeDatasetKey, isForecastValidForDataset, type StoredForecastPayload } from '@/lib/dataset-fingerprint';
import { useCurrency } from '@/contexts/currency-context';
import { DatasetEmptyState, buildDemoSalesStorage } from '@/components/dataset-empty-state';
import { ReportsSkeleton } from '@/components/page-skeletons';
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
  const [salesStorage, setSalesStorage, isSalesHydrated] = useLocalStorage<{ currentData: string; history: unknown[] }>('sales-data', { currentData: '', history: [] });
  // Inventory is stored as 'inventory-data' which is an array of items
  const [inventoryStorage] = useLocalStorage<Record<string, unknown>[]>('inventory-data', []);
  const [forecastStorage] = useLocalStorage<StoredForecastPayload & { forecastData: string }>('forecast-data', { forecastData: '' });
  const [pastPromotions] = useLocalStorage<{ revenue_lift?: number; projected_revenue?: number; status?: string }[]>('past-promotions', []);

  // --- State ---
  const [reportTitle, setReportTitle] = useState('CommerceCast Executive Report');
  const [detailLevel, setDetailLevel] = useState<ReportDetailLevel>('summary');
  const [companyName, setCompanyName] = useState<string>('');
  const [previewZoom, setPreviewZoom] = useState<'fit' | '100' | '125'>('fit');
  const [fitScale, setFitScale] = useState<number>(0.85);
  const [templateHeight, setTemplateHeight] = useState<number>(1123);
  const previewViewportRef = useRef<HTMLDivElement>(null);
  const [rangeState, setRangeState] = useState<{ datasetKey: string; range?: DateRange }>({
    datasetKey: '',
  });

  useEffect(() => {
    const syncBrand = () => {
      try {
        setCompanyName(window.localStorage.getItem('companyName')?.trim() || '');
      } catch {
        setCompanyName('');
      }
    };
    const timer = window.setTimeout(syncBrand, 0);
    window.addEventListener('commercecast:profile-updated', syncBrand);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('commercecast:profile-updated', syncBrand);
    };
  }, []);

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

  useEffect(() => {
    const A4_WIDTH_PX = 794;
    const updateDimensions = () => {
      const vp = previewViewportRef.current;
      if (vp) {
        const available = Math.max(240, vp.clientWidth - 8);
        setFitScale(Math.min(1, Number((available / A4_WIDTH_PX).toFixed(3))));
      }
      if (reportRef.current) {
        setTemplateHeight(Math.max(1123, reportRef.current.scrollHeight));
      }
    };
    updateDimensions();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(updateDimensions);
    if (previewViewportRef.current) observer.observe(previewViewportRef.current);
    if (reportRef.current) observer.observe(reportRef.current);
    return () => observer.disconnect();
  }, [sections, previewZoom, detailLevel]);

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

  const { defaultDateRange, datasetBounds } = useMemo<{
    defaultDateRange: DateRange;
    datasetBounds: { minDate?: Date; maxDate?: Date; presets: DateRangePreset[] };
  }>(() => {
    if (parsedSales.length === 0) {
      return {
        defaultDateRange: { from: startOfMonth(new Date()), to: endOfMonth(new Date()) },
        datasetBounds: { presets: [] },
      };
    }
    let minStr = parsedSales[0].date;
    let maxStr = parsedSales[0].date;
    for (const r of parsedSales) {
      if (r.date < minStr) minStr = r.date;
      if (r.date > maxStr) maxStr = r.date;
    }
    const minDate = parseYmdLocal(minStr);
    const maxDate = parseYmdLocal(maxStr);
    const spanDays =
      Math.round(
        (Date.UTC(maxDate.getFullYear(), maxDate.getMonth(), maxDate.getDate()) -
          Date.UTC(minDate.getFullYear(), minDate.getMonth(), minDate.getDate())) /
          86400000
      ) + 1;
    const start30 = subDays(maxDate, 29);
    const presets: DateRangePreset[] = [];
    if (spanDays >= 7) presets.push({ label: 'Last 7 days', range: { from: subDays(maxDate, 6), to: maxDate } });
    if (spanDays >= 14) presets.push({ label: 'Last 14 days', range: { from: subDays(maxDate, 13), to: maxDate } });
    if (spanDays >= 30) presets.push({ label: 'Last 30 days', range: { from: subDays(maxDate, 29), to: maxDate } });
    presets.push({ label: 'Full Dataset', range: { from: minDate, to: maxDate } });

    return {
      defaultDateRange: {
        from: start30 < minDate ? minDate : start30,
        to: maxDate,
      },
      datasetBounds: { minDate, maxDate, presets },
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

  const parsedForecastRows = useMemo(() => {
    if (
      !forecastStorage.forecastData ||
      !isForecastValidForDataset(forecastStorage, activeDatasetKey, { requireAggregate: true })
    ) {
      return [];
    }
    let forecastRaw: Record<string, unknown>[] = [];
    try {
      const parsedJson = JSON.parse(forecastStorage.forecastData);
      if (Array.isArray(parsedJson)) {
        forecastRaw = parsedJson;
      }
    } catch {
      forecastRaw = parseCommerceCsv(forecastStorage.forecastData).rows as Record<string, unknown>[];
    }
    return forecastRaw.map((row) => ({
      date: String(row.date ?? row.ds ?? ''),
      predicted_sales: Number(row.yhat ?? row.predicted_sales ?? row.sales ?? 0),
      yhat_lower: row.yhat_lower !== undefined ? Number(row.yhat_lower) : undefined,
      yhat_upper: row.yhat_upper !== undefined ? Number(row.yhat_upper) : undefined,
    }));
  }, [forecastStorage, activeDatasetKey]);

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

    const forecast = parsedForecastRows.map((row) => ({
      ...row,
      yhat: row.predicted_sales,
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
        title: reportTitle.trim() || 'CommerceCast Executive Report',
        companyName: companyName || undefined,
        currency,
        detailLevel,
      }
    );
  }, [parsedSales, inventoryStorage, parsedForecastRows, pastPromotions, sections, dateRange, reportTitle, companyName, currency, detailLevel]);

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

      {!isSalesHydrated ? (
        <ReportsSkeleton />
      ) : parsedSales.length === 0 ? (
        <DatasetEmptyState
          title="No report data yet"
          description="Upload your sales dataset in Data Sources or load the demo dataset to generate executive reports."
          onLoadDemo={handleLoadDemoDataset}
        />
      ) : (
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Configuration Panel */}
        <div className="lg:col-span-1 space-y-6">
          <Card className="rounded-lg border-border/70">
            <CardHeader>
              <CardTitle className="text-base">Report Builder</CardTitle>
              <CardDescription>Customize title, period, and included sections</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              {/* Report Title */}
              <div className="space-y-2">
                <Label htmlFor="report-title">Report Title</Label>
                <Input
                  id="report-title"
                  value={reportTitle}
                  onChange={(e) => setReportTitle(e.target.value)}
                  placeholder="CommerceCast Executive Report"
                  className="rounded-md"
                />
              </div>

              {/* Date Range */}
              <div className="space-y-2">
                <Label>Report Period</Label>
                <div>
                  <DateRangePicker
                    date={dateRange}
                    setDate={setDateRangeOverride}
                    presets={datasetBounds.presets}
                    minDate={datasetBounds.minDate}
                    maxDate={datasetBounds.maxDate}
                    className="w-fit max-w-full"
                  />
                </div>
              </div>

              {/* Detail Level */}
              <div className="space-y-2">
                <Label>Report Scope</Label>
                <div className="grid grid-cols-2 gap-1.5 rounded-md border border-border/70 bg-muted/30 p-1">
                  <Button
                    type="button"
                    size="sm"
                    variant={detailLevel === 'summary' ? 'default' : 'ghost'}
                    className="h-7 text-xs rounded-md"
                    onClick={() => setDetailLevel('summary')}
                  >
                    1-Page Brief
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={detailLevel === 'detailed' ? 'default' : 'ghost'}
                    className="h-7 text-xs rounded-md"
                    onClick={() => setDetailLevel('detailed')}
                  >
                    Detailed Multi-Page
                  </Button>
                </div>
              </div>

              {/* Sections */}
              <div className="space-y-3">
                <Label>Content Sections</Label>
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center space-x-2">
                      <Checkbox
                        id="exec"
                        checked={sections.executive_summary}
                        onCheckedChange={() => toggleSection('executive_summary')}
                      />
                      <Label htmlFor="exec" className="font-normal cursor-pointer">Executive Summary</Label>
                    </div>
                    <Badge variant="outline" className="rounded-full text-[10px]">Ready</Badge>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center space-x-2">
                      <Checkbox
                        id="sales"
                        checked={sections.sales}
                        onCheckedChange={() => toggleSection('sales')}
                      />
                      <Label htmlFor="sales" className="font-normal cursor-pointer">Sales Performance</Label>
                    </div>
                    <Badge variant="outline" className="rounded-full text-[10px]">Ready</Badge>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center space-x-2">
                      <Checkbox
                        id="inv"
                        checked={sections.inventory}
                        onCheckedChange={() => toggleSection('inventory')}
                      />
                      <Label htmlFor="inv" className="font-normal cursor-pointer">Inventory Health</Label>
                    </div>
                    <Badge variant="outline" className="rounded-full text-[10px]">Ready</Badge>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center space-x-2">
                      <Checkbox
                        id="promo"
                        checked={sections.promotions}
                        onCheckedChange={() => toggleSection('promotions')}
                      />
                      <Label htmlFor="promo" className="font-normal cursor-pointer">Promotions Analysis</Label>
                    </div>
                    {pastPromotions.length > 0 ? (
                      <Badge variant="outline" className="rounded-full text-[10px]">Ready</Badge>
                    ) : (
                      <Link href="/dashboard/promotions" className="text-[11px] text-primary hover:underline">
                        Launch promo
                      </Link>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center space-x-2">
                      <Checkbox
                        id="comp"
                        checked={sections.comparison}
                        onCheckedChange={() => toggleSection('comparison')}
                      />
                      <Label htmlFor="comp" className="font-normal cursor-pointer">Comparison Insights</Label>
                    </div>
                    <Badge variant="outline" className="rounded-full text-[10px]">Ready</Badge>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center space-x-2">
                      <Checkbox
                        id="forecast"
                        checked={sections.forecast}
                        onCheckedChange={() => toggleSection('forecast')}
                      />
                      <Label htmlFor="forecast" className="font-normal cursor-pointer">Forecast Outlook</Label>
                    </div>
                    {parsedForecastRows.length > 0 ? (
                      <Badge variant="outline" className="rounded-full text-[10px]">Ready</Badge>
                    ) : (
                      <Link href="/dashboard/forecasting" className="text-[11px] text-primary hover:underline">
                        Run forecast
                      </Link>
                    )}
                  </div>
                </div>
              </div>

              <Button className="w-full rounded-md" onClick={handleDownloadPDF} disabled={isGenerating}>
                {isGenerating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FileText className="mr-2 h-4 w-4" />}
                {isGenerating ? 'Generating PDF...' : 'Download PDF Report'}
              </Button>
            </CardContent>
          </Card>

          <Card className="rounded-lg border-border/70">
            <CardHeader>
              <CardTitle className="text-base">Data Export</CardTitle>
              <CardDescription>Download structured CSV and JSON bundles</CardDescription>
            </CardHeader>
            <CardContent>
              <ExportActions data={reportData} forecastRows={parsedForecastRows} />
            </CardContent>
          </Card>
        </div>

        {/* Live Preview (Auto-Fit & Zoomable) */}
        <div className="lg:col-span-2 bg-muted/30 p-5 sm:p-6 rounded-lg border border-border/70 flex flex-col">
          <div className="mb-4 flex flex-wrap justify-between items-center gap-3">
            <div>
              <h3 className="text-sm font-semibold text-foreground">Live Preview (A4 Layout)</h3>
              <p className="text-xs text-muted-foreground">
                {previewZoom === 'fit'
                  ? `Auto-fitted (${Math.round(fitScale * 100)}%) · exact capture used for PDF`
                  : `Zoomed to ${previewZoom}% · scroll horizontally or vertically to inspect`}
              </p>
            </div>
            <div className="flex items-center gap-1 rounded-md border border-border/70 bg-background p-0.5">
              {([
                { id: 'fit', label: 'Fit' },
                { id: '100', label: '100%' },
                { id: '125', label: '125%' },
              ] as const).map((z) => (
                <Button
                  key={z.id}
                  type="button"
                  size="sm"
                  variant={previewZoom === z.id ? 'default' : 'ghost'}
                  className="h-7 px-2.5 text-xs rounded-md"
                  onClick={() => setPreviewZoom(z.id)}
                >
                  {z.label}
                </Button>
              ))}
            </div>
          </div>

          {(() => {
            const activeScale = previewZoom === 'fit' ? fitScale : Number(previewZoom) / 100;
            const scaledWidth = Math.round(794 * activeScale);
            const scaledHeight = Math.round(templateHeight * activeScale);
            return (
              <div
                ref={previewViewportRef}
                className={
                  previewZoom === 'fit'
                    ? 'max-h-[820px] overflow-y-auto overflow-x-hidden flex justify-center'
                    : 'max-h-[820px] overflow-y-auto overflow-x-auto'
                }
              >
                <div
                  className="shrink-0 overflow-hidden"
                  style={{
                    width: `${scaledWidth}px`,
                    height: `${scaledHeight}px`,
                  }}
                >
                  <div
                    className="origin-top-left"
                    style={{
                      width: '210mm',
                      transform: `scale(${activeScale})`,
                    }}
                  >
                    <ReportTemplate
                      ref={reportRef}
                      data={reportData}
                      config={{
                        sections,
                        dateRange: {
                          from: dateRange?.from ?? startOfMonth(new Date()),
                          to: dateRange?.to ?? endOfMonth(new Date()),
                        },
                        title: reportTitle.trim() || 'CommerceCast Executive Report',
                        companyName: companyName || undefined,
                        currency,
                        detailLevel,
                      }}
                    />
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      </div>
      )}
    </div>
  );
}
