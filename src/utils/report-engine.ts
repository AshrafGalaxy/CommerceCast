import { format, subDays } from 'date-fns';
import { formatCurrencyValue, type CurrencyCode } from '@/contexts/currency-context';

const getCalendarSpanDays = (from: Date, to: Date): number => {
    const a = Date.UTC(from.getFullYear(), from.getMonth(), from.getDate());
    const b = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate());
    return Math.round(Math.abs(b - a) / 86400000) + 1;
};

const filterSalesByDateRange = <T extends { date: string }>(rows: T[], from: Date, to: Date): T[] => {
    const fromStr = format(from, 'yyyy-MM-dd');
    const toStr = format(to, 'yyyy-MM-dd');
    const [start, end] = fromStr <= toStr ? [fromStr, toStr] : [toStr, fromStr];
    return rows.filter((d) => d.date >= start && d.date <= end);
};

// --- Types ---

export type ReportSection = 'executive_summary' | 'sales' | 'inventory' | 'promotions' | 'comparison' | 'forecast';

export type ReportDetailLevel = 'summary' | 'detailed';

export type ReportConfig = {
    sections: Record<ReportSection, boolean>;
    dateRange: { from: Date; to: Date };
    title: string;
    companyName?: string;
    currency?: CurrencyCode;
    detailLevel?: ReportDetailLevel;
};

export type ReportData = {
    sales?: {
        totalRevenue: number;
        totalUnits: number;
        transactions: number;
        avgOrderValue: number;
        revenueTrend: { date: string; value: number }[];
        topProducts: { name: string; revenue: number; units?: number }[];
        categoryBreakdown?: { name: string; revenue: number; units: number }[];
        regionBreakdown?: { name: string; revenue: number; units: number }[];
        paymentBreakdown?: { name: string; revenue: number; orders: number }[];
        customerMetrics?: {
            uniqueCustomers: number;
            repeatCustomers: number;
            repeatRatePct: number;
            avgSpendPerCustomer: number;
        };
    };
    inventory?: {
        totalStockValue: number;
        totalSkus: number;
        overstockCount: number;
        lowStockCount: number;
        outOfStockCount: number;
        topLowStock: { name: string; stock: number; reorder?: number; stockValue?: number; status?: string }[];
    };
    promotions?: {
        activeCampaigns: number;
        totalLift: number;
        promoRevenue: number;
    };
    comparison?: {
        periodA: string;
        periodB: string;
        revenueChange: number;
        hasPriorData: boolean;
    };
    forecast?: {
        predictedRevenue: number;
        predictedUnits: number;
        horizonDays: number;
        confidence: number;
        growthRate?: number;
    };
    summary?: string;
};

// --- Aggregation Logic ---

export const generateReportData = (
    salesData: Array<{
        date: string;
        revenue?: number;
        sales?: number;
        product_id?: string;
        product_category?: string;
        product_name?: string;
        region?: string;
        payment_method?: string;
        customer_id?: string;
    }>,
    inventoryData: Array<{ stock_level?: number; stock_value?: number; unit_cost?: number; unit_price?: number; reorder_point?: number; is_overstocked?: boolean; status?: string; product_id?: string; product_name?: string }>,
    promoData: Array<{ lift?: number; revenue?: number }>,
    forecastData: Array<{ yhat?: number }>,
    config: ReportConfig
): ReportData => {
    const { from, to } = config.dateRange;
    const isDetailed = config.detailLevel === 'detailed';
    const report: ReportData = {};

    // 1. Sales Data
    if (config.sections.sales && salesData.length > 0) {
        const filteredSales = filterSalesByDateRange(salesData, from, to);
        const totalRevenue = filteredSales.reduce((sum, d) => sum + (Number(d.revenue) || 0), 0);
        const totalUnits = filteredSales.reduce((sum, d) => sum + (Number(d.sales) || 0), 0);

        // Group by product for top products
        const productMap = new Map<string, { revenue: number; units: number }>();
        const categoryMap = new Map<string, { revenue: number; units: number }>();
        const regionMap = new Map<string, { revenue: number; units: number }>();
        const paymentMap = new Map<string, { revenue: number; orders: number }>();
        const customerOrderCounts = new Map<string, number>();

        filteredSales.forEach(d => {
            const pid = d.product_id || d.product_name || 'Unknown';
            const rev = Number(d.revenue) || 0;
            const qty = Number(d.sales) || 0;
            const cur = productMap.get(pid) || { revenue: 0, units: 0 };
            cur.revenue += rev;
            cur.units += qty;
            productMap.set(pid, cur);

            if (isDetailed) {
                const cat = d.product_category || 'Uncategorized';
                const catCur = categoryMap.get(cat) || { revenue: 0, units: 0 };
                catCur.revenue += rev;
                catCur.units += qty;
                categoryMap.set(cat, catCur);

                const reg = d.region || 'Unknown';
                const regCur = regionMap.get(reg) || { revenue: 0, units: 0 };
                regCur.revenue += rev;
                regCur.units += qty;
                regionMap.set(reg, regCur);

                const pm = d.payment_method && d.payment_method !== 'N/A' ? d.payment_method : 'Other';
                const pmCur = paymentMap.get(pm) || { revenue: 0, orders: 0 };
                pmCur.revenue += rev;
                pmCur.orders += 1;
                paymentMap.set(pm, pmCur);

                const cid = d.customer_id && d.customer_id !== 'N/A' ? d.customer_id : '';
                if (cid) {
                    customerOrderCounts.set(cid, (customerOrderCounts.get(cid) || 0) + 1);
                }
            }
        });
        const topProducts = Array.from(productMap.entries())
            .map(([name, val]) => ({ name, revenue: val.revenue, units: val.units }))
            .sort((a, b) => b.revenue - a.revenue)
            .slice(0, isDetailed ? 15 : 5);
        const categoryBreakdown = isDetailed
            ? Array.from(categoryMap.entries())
                .map(([name, val]) => ({ name, revenue: val.revenue, units: val.units }))
                .sort((a, b) => b.revenue - a.revenue)
            : undefined;
        const regionBreakdown = isDetailed
            ? Array.from(regionMap.entries())
                .map(([name, val]) => ({ name, revenue: val.revenue, units: val.units }))
                .sort((a, b) => b.revenue - a.revenue)
            : undefined;
        const paymentBreakdown = isDetailed
            ? Array.from(paymentMap.entries())
                .map(([name, val]) => ({ name, revenue: val.revenue, orders: val.orders }))
                .sort((a, b) => b.revenue - a.revenue)
            : undefined;
        const uniqueCustomers = customerOrderCounts.size;
        const repeatCustomers = Array.from(customerOrderCounts.values()).filter(c => c > 1).length;
        const customerMetrics = isDetailed && uniqueCustomers > 0
            ? {
                uniqueCustomers,
                repeatCustomers,
                repeatRatePct: (repeatCustomers / uniqueCustomers) * 100,
                avgSpendPerCustomer: totalRevenue / uniqueCustomers,
            }
            : undefined;

        // Daily trend
        const trendMap = new Map<string, number>();
        filteredSales.forEach(d => {
            const current = trendMap.get(d.date) || 0;
            trendMap.set(d.date, current + (Number(d.revenue) || 0));
        });
        const revenueTrend = Array.from(trendMap.entries())
            .map(([date, value]) => ({ date, value }))
            .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

        const transactions = filteredSales.length;
        const avgOrderValue = transactions > 0 ? totalRevenue / transactions : 0;

        report.sales = {
            totalRevenue,
            totalUnits,
            transactions,
            avgOrderValue,
            topProducts,
            revenueTrend,
            categoryBreakdown,
            regionBreakdown,
            paymentBreakdown,
            customerMetrics,
        };
    }

    // 2. Inventory Data
    if (config.sections.inventory && inventoryData.length > 0) {
        const totalStockValue = inventoryData.reduce((sum, d) => {
            if (typeof d.stock_value === 'number' && Number.isFinite(d.stock_value)) {
                return sum + d.stock_value;
            }
            const unitVal = Number(d.unit_cost ?? d.unit_price) || 0;
            return sum + (Number(d.stock_level) || 0) * unitVal;
        }, 0);
        const totalSkus = inventoryData.length;
        const overstockCount = inventoryData.filter(d => Boolean(d.is_overstocked)).length;
        const lowStockCount = inventoryData.filter(d => {
            const stock = Number(d.stock_level) || 0;
            const reorder = Number(d.reorder_point ?? 20);
            return stock > 0 && stock <= reorder;
        }).length;
        const outOfStockCount = inventoryData.filter(d => (Number(d.stock_level) || 0) <= 0).length;
        const topLowStock = inventoryData
            .filter(d => isDetailed || (Number(d.stock_level) || 0) <= (Number(d.reorder_point ?? 20)))
            .sort((a, b) => (Number(a.stock_level) || 0) - (Number(b.stock_level) || 0))
            .slice(0, isDetailed ? 15 : 5)
            .map(d => {
                const stock = Number(d.stock_level) || 0;
                const unitVal = Number(d.unit_cost ?? d.unit_price) || 0;
                const stockValue =
                    typeof d.stock_value === 'number' && Number.isFinite(d.stock_value)
                        ? d.stock_value
                        : stock * unitVal;
                return {
                    name: d.product_name || d.product_id || 'Unknown',
                    stock,
                    reorder: Number(d.reorder_point ?? 20),
                    stockValue,
                    status: d.status,
                };
            });

        report.inventory = {
            totalStockValue,
            totalSkus,
            overstockCount,
            lowStockCount,
            outOfStockCount,
            topLowStock,
        };
    }

    // 3. Promotions Data
    if (config.sections.promotions && promoData.length > 0) {
        // Assuming promoData has 'lift' and 'revenue' fields
        const activeCampaigns = promoData.length; // Simplified
        const totalLift = promoData.reduce((sum, d) => sum + (Number(d.lift) || 0), 0);
        const promoRevenue = promoData.reduce((sum, d) => sum + (Number(d.revenue) || 0), 0);

        report.promotions = { activeCampaigns, totalLift, promoRevenue };
    }

    // 4. Comparison (compares selected period vs immediately preceding calendar window)
    if (config.sections.comparison && salesData.length > 0) {
        const currentSales = filterSalesByDateRange(salesData, from, to);
        const currentRevenue = currentSales.reduce((sum, d) => sum + (Number(d.revenue) || 0), 0);

        const baseStart = from <= to ? from : to;
        const spanDays = getCalendarSpanDays(from, to);
        const prevTo = subDays(baseStart, 1);
        const prevFrom = subDays(prevTo, spanDays - 1);

        const prevSales = filterSalesByDateRange(salesData, prevFrom, prevTo);
        const prevRevenue = prevSales.reduce((sum, d) => sum + (Number(d.revenue) || 0), 0);
        const hasPriorData = prevSales.length > 0 && prevRevenue > 0;

        const revenueChange = hasPriorData ? ((currentRevenue - prevRevenue) / prevRevenue) * 100 : 0;

        report.comparison = {
            periodA: `${from.toLocaleDateString()} - ${to.toLocaleDateString()}`,
            periodB: `${prevFrom.toLocaleDateString()} - ${prevTo.toLocaleDateString()}`,
            revenueChange,
            hasPriorData,
        };
    }

    // 5. Forecast Data (convert forecasted units to projected revenue and compare daily run-rates)
    if (config.sections.forecast && forecastData.length > 0) {
        const predictedUnits = forecastData.reduce((sum, d) => sum + (Number(d.yhat) || 0), 0);
        const totalHistRevenue = salesData.reduce((sum, d) => sum + (Number(d.revenue) || 0), 0);
        const totalHistUnits = salesData.reduce((sum, d) => sum + (Number(d.sales) || 0), 0);
        const avgUnitPrice = totalHistUnits > 0 && totalHistRevenue > 0 ? totalHistRevenue / totalHistUnits : 1;
        const predictedRevenue = predictedUnits * avgUnitPrice;

        const periodSales = filterSalesByDateRange(salesData, from, to);
        const periodRevenue = periodSales.reduce((sum, d) => sum + (Number(d.revenue) || 0), 0);
        const spanDays = getCalendarSpanDays(from, to);
        const historicalDailyRev = periodRevenue / Math.max(1, spanDays);
        const predictedDailyRev = predictedRevenue / Math.max(1, forecastData.length);

        const growthRate =
            historicalDailyRev > 0
                ? ((predictedDailyRev - historicalDailyRev) / historicalDailyRev) * 100
                : undefined;

        report.forecast = {
            predictedRevenue,
            predictedUnits: Math.round(predictedUnits),
            horizonDays: forecastData.length,
            confidence: 0.85,
            growthRate,
        };
    }

    // 6. Executive Summary (Deterministic for robustness)
    if (config.sections.executive_summary) {
        const lines = [];
        if (report.sales) {
            lines.push(`Total revenue for the period was ${formatCurrencyValue(report.sales.totalRevenue, config.currency ?? 'INR')}.`);
            lines.push(`Top performing product was ${report.sales.topProducts[0]?.name || 'N/A'}.`);
        }
        if (report.comparison) {
            if (report.comparison.hasPriorData) {
                lines.push(`Revenue ${report.comparison.revenueChange >= 0 ? 'increased' : 'decreased'} by ${Math.abs(report.comparison.revenueChange).toFixed(1)}% compared to the previous period.`);
            } else {
                lines.push('Prior-period comparison data is not available before the selected range.');
            }
        }
        if (report.inventory) {
            lines.push(`Inventory health check shows ${report.inventory.lowStockCount} items below reorder point.`);
        }
        if (report.forecast && report.forecast.growthRate !== undefined) {
            lines.push(`Forecast models predict a ${report.forecast.growthRate >= 0 ? 'positive' : 'negative'} daily run-rate trend of ${Math.abs(report.forecast.growthRate).toFixed(1)}% ahead.`);
        }
        report.summary = lines.join(' ');
    }

    return report;
};
