import React from 'react';
import { Button } from '@/components/ui/button';
import { FileSpreadsheet, FileJson, Package, TrendingUp } from 'lucide-react';
import { ReportData } from '@/utils/report-engine';
import { toast } from '@/hooks/use-toast';

interface ExportActionsProps {
    data: ReportData;
    forecastRows?: Array<{ date: string; predicted_sales: number; yhat_lower?: number; yhat_upper?: number }>;
}

export const ExportActions: React.FC<ExportActionsProps> = ({ data, forecastRows = [] }) => {

    const handleExportSales = () => {
        if (!data.sales?.revenueTrend) return;

        import('@/utils/export-utils').then(({ exportToCSV }) => {
            const exportData = data.sales!.revenueTrend.map(d => ({
                Date: d.date,
                Revenue: d.value
            }));
            exportToCSV(exportData, 'sales_trend_report');
            toast({
                title: 'Sales Trend Exported',
                description: 'Your daily sales revenue CSV has been downloaded.',
            });
        });
    };

    const handleExportTopProducts = () => {
        if (!data.sales?.topProducts || data.sales.topProducts.length === 0) return;

        import('@/utils/export-utils').then(({ exportToCSV }) => {
            const exportData = data.sales!.topProducts.map((p, idx) => ({
                Rank: idx + 1,
                Product: p.name,
                Revenue: p.revenue,
            }));
            exportToCSV(exportData, 'top_products_report');
            toast({
                title: 'Top Products Exported',
                description: 'Your top products CSV has been downloaded.',
            });
        });
    };

    const handleExportInventory = () => {
        if (!data.inventory?.topLowStock) return;

        import('@/utils/export-utils').then(({ exportToCSV }) => {
            const exportData = data.inventory!.topLowStock.map(d => ({
                'Product Name': d.name,
                'Stock Level': d.stock
            }));
            exportToCSV(exportData, 'inventory_low_stock');
            toast({
                title: 'Inventory Report Exported',
                description: 'Your low-stock inventory CSV has been downloaded.',
            });
        });
    };

    const handleExportForecast = () => {
        if (forecastRows.length === 0) return;

        import('@/utils/export-utils').then(({ exportToCSV }) => {
            const exportData = forecastRows.map(r => ({
                Date: r.date,
                Predicted_Units: r.predicted_sales,
                Lower_P10: r.yhat_lower ?? '',
                Upper_P90: r.yhat_upper ?? '',
            }));
            exportToCSV(exportData, 'forecast_outlook');
            toast({
                title: 'Forecast Exported',
                description: 'Your forecast horizon CSV has been downloaded.',
            });
        });
    };

    const handleExportExecutiveJson = () => {
        if (!data || Object.keys(data).length === 0) return;
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `commercecast_executive_report_${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        URL.revokeObjectURL(url);
        toast({
            title: 'Executive JSON Exported',
            description: 'Downloaded structured JSON report bundle.',
        });
    };

    return (
        <div className="grid grid-cols-1 gap-2.5">
            <Button variant="outline" size="sm" className="w-full justify-start rounded-md" onClick={handleExportSales} disabled={!data.sales}>
                <FileSpreadsheet className="mr-2 h-4 w-4 text-emerald-600" />
                Sales Trend (CSV)
            </Button>
            <Button variant="outline" size="sm" className="w-full justify-start rounded-md" onClick={handleExportTopProducts} disabled={!data.sales?.topProducts?.length}>
                <Package className="mr-2 h-4 w-4 text-primary" />
                Top Products (CSV)
            </Button>
            <Button variant="outline" size="sm" className="w-full justify-start rounded-md" onClick={handleExportInventory} disabled={!data.inventory}>
                <FileSpreadsheet className="mr-2 h-4 w-4 text-amber-600" />
                Inventory Health (CSV)
            </Button>
            <Button variant="outline" size="sm" className="w-full justify-start rounded-md" onClick={handleExportForecast} disabled={forecastRows.length === 0}>
                <TrendingUp className="mr-2 h-4 w-4 text-indigo-600" />
                Forecast Outlook (CSV)
            </Button>
            <Button variant="outline" size="sm" className="w-full justify-start rounded-md" onClick={handleExportExecutiveJson} disabled={Object.keys(data).length === 0}>
                <FileJson className="mr-2 h-4 w-4 text-muted-foreground" />
                Executive Bundle (JSON)
            </Button>
        </div>
    );
};
