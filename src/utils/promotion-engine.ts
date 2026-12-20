
import { OVERSTOCK_DAYS_THRESHOLD } from '@/lib/inventory-health';

export type PromotionMetric = {
    product_id: string;
    category?: string;
    subcategory?: string;
    current_stock: number;
    daily_velocity: number; // Average Daily Sales (ADS)
    forecasted_demand_30d: number;
    days_of_supply: number;
    status: 'Overstock' | 'Healthy' | 'Low Stock';
    base_recommendation: string;
};

export type SalesRecord = {
    date: string;
    sales?: number;
    quantity?: number;
    product_id?: string;
    product_category?: string;
    product_sub_category?: string;
    [key: string]: unknown;
};

export function calculatePromotionMetrics(
    historicalData: SalesRecord[],
    inventory: { product_id: string; quantity: number; reorder_point?: number }[],
    forecastData: Array<{ yhat?: number; predicted_sales?: number }>,
    options?: { useForecastShare?: boolean }
): PromotionMetric[] {
    const metrics: PromotionMetric[] = [];

    // 1. Calculate Velocity (ADS) per product from last 30 days of history
    const productVelocity: Record<string, number> = {};
    const productInfo: Record<string, { category?: string; subcategory?: string }> = {};

    const parseUtcMs = (ymd: string) => {
        const parts = ymd.split('-').map(Number);
        if (parts.length === 3 && parts[0] && parts[1] && parts[2]) {
            return Date.UTC(parts[0], parts[1] - 1, parts[2]);
        }
        const t = new Date(ymd).getTime();
        return Number.isNaN(t) ? 0 : t;
    };

    const sortedHistory = [...historicalData].sort((a, b) => parseUtcMs(b.date) - parseUtcMs(a.date));

    // Take last 30 days relative to the LATEST date in the dataset using UTC calendar arithmetic
    const latestMs = sortedHistory.length > 0 ? parseUtcMs(sortedHistory[0].date) : Date.now();
    const earliestMs = sortedHistory.length > 0 ? parseUtcMs(sortedHistory[sortedHistory.length - 1].date) : latestMs;
    const thirtyDaysAgoMs = latestMs - 29 * 86400000;

    const windowStartMs = Math.max(thirtyDaysAgoMs, earliestMs);
    const observedSpanDays =
      latestMs > windowStartMs
        ? Math.max(1, Math.min(30, Math.round((latestMs - windowStartMs) / 86400000) + 1))
        : 1;

    const recentHistory = sortedHistory.filter(d => parseUtcMs(d.date) >= thirtyDaysAgoMs);

    // Use all history to get product info if recent is empty
    historicalData.forEach(record => {
        if (record.product_id && !productInfo[record.product_id]) {
            productInfo[record.product_id] = {
                category: record.product_category || (record.category ? String(record.category) : undefined),
                subcategory: record.product_sub_category || (record.sub_category ? String(record.sub_category) : record.subcategory ? String(record.subcategory) : undefined)
            };
        }
    });

    recentHistory.forEach(record => {
        if (!record.product_id) return;
        const qty = typeof record.sales === 'string' ? parseFloat(record.sales) : (record.sales || record.quantity || 0);

        if (!productVelocity[record.product_id]) {
            productVelocity[record.product_id] = 0;
        }
        productVelocity[record.product_id] += qty;
    });

    // Calculate Total Velocity for Share
    let totalVelocity = 0;
    Object.values(productVelocity).forEach(v => totalVelocity += v);

    // Calculate Total Forecast (Next 30 days) only when forecast covers aggregate store scope
    const useForecastShare = options?.useForecastShare !== false;
    let totalForecast30d = 0;
    if (useForecastShare && Array.isArray(forecastData)) {
        totalForecast30d = forecastData
            .slice(0, 30)
            .reduce((sum, day) => sum + Number(day.yhat ?? day.predicted_sales ?? 0), 0);
    }

    inventory.forEach(item => {
        const velocityTotal = productVelocity[item.product_id] || 0;
        // ADS = Total Sales / observed days in window (up to 30)
        const ads = velocityTotal / observedSpanDays;

        // Forecast Share (only when aggregate forecast exists; otherwise fall back to 30d run-rate)
        const share = totalVelocity > 0 ? velocityTotal / totalVelocity : 0;
        const forecastedDemand = useForecastShare && totalForecast30d > 0 ? totalForecast30d * share : ads * 30;

        // Days of Supply (0 stock is never overstocked)
        const dailyDemand = forecastedDemand > 0 ? (forecastedDemand / 30) : ads;
        const daysOfSupply = item.quantity <= 0 ? 0 : dailyDemand > 0 ? item.quantity / dailyDemand : 999;

        const reorderPoint = item.reorder_point ?? 30;
        let status: 'Overstock' | 'Healthy' | 'Low Stock' = 'Healthy';
        let recommendation = 'Standard Promotion';

        if (item.quantity <= 0 || item.quantity <= reorderPoint) {
            status = 'Low Stock';
            recommendation = 'Do Not Promote (Restock Needed)';
        } else if (daysOfSupply > OVERSTOCK_DAYS_THRESHOLD) {
            status = 'Overstock';
            recommendation = 'Clearance Sale (20-50% Off)';
        } else {
            status = 'Healthy';
            recommendation = 'Bundle / Upsell (Maximize Margin)';
        }

        metrics.push({
            product_id: item.product_id,
            category: productInfo[item.product_id]?.category || 'Uncategorized',
            subcategory: productInfo[item.product_id]?.subcategory || '',
            current_stock: item.quantity,
            daily_velocity: parseFloat(ads.toFixed(2)),
            forecasted_demand_30d: parseFloat(forecastedDemand.toFixed(0)),
            days_of_supply: parseFloat(daysOfSupply.toFixed(1)),
            status,
            base_recommendation: recommendation
        });
    });

    return metrics;
}

export type PromotionCard = {
    type: 'High Confidence' | 'Seasonal' | 'Clearance';
    title: string;
    target: string;
    reason: string;
    suggested_action: string;
    expected_impact: string;
    confidence: number;
    products: string[];
};

export function generatePromotionCards(
    metrics: PromotionMetric[],
    options?: { latestMonth?: number }
): PromotionCard[] {
    const cards: PromotionCard[] = [];

    // 1. Clearance Opportunity
    const overstockItems = metrics.filter(m => m.status === 'Overstock');
    if (overstockItems.length > 0) {
        const topOverstock = overstockItems.sort((a, b) => b.days_of_supply - a.days_of_supply).slice(0, 5);
        cards.push({
            type: 'Clearance',
            title: 'Clearance Opportunity',
            target: `${overstockItems.length} slow-moving products`,
            reason: `Low sales for 60+ days. Cash tied up in inventory.`,
            suggested_action: '30-40% off to clear inventory',
            expected_impact: 'Recover capital and free up storage space.',
            confidence: 95,
            products: topOverstock.map(p => p.product_id)
        });
    }

    // 2. High Confidence (Healthy items with high velocity)
    const healthyHighVelocity = metrics.filter(m => m.status === 'Healthy' && m.daily_velocity > 5); // Threshold for "High Velocity"
    if (healthyHighVelocity.length > 0) {
        cards.push({
            type: 'High Confidence',
            title: 'High Confidence Recommendation',
            target: 'Top Selling Category',
            reason: 'Strong daily velocity indicates high demand elasticity.',
            suggested_action: '15-20% off to maximize volume',
            expected_impact: 'Significant revenue lift with minimal margin erosion.',
            confidence: 88,
            products: healthyHighVelocity.slice(0, 5).map(p => p.product_id)
        });
    }

    // 3. Seasonal opportunity for Q4 peak months based on the dataset's latest date
    const currentMonth = options?.latestMonth ?? new Date().getUTCMonth();
    if (currentMonth >= 9 && metrics.length > 0) {
        const seasonalTop = [...metrics]
            .sort((a, b) => b.daily_velocity - a.daily_velocity)
            .slice(0, 5)
            .map(p => p.product_id);
        cards.push({
            type: 'Seasonal',
            title: 'Seasonal Opportunity',
            target: `Top ${seasonalTop.length} Q4 products`,
            reason: 'Peak Q4 retail window typically drives higher basket sizes.',
            suggested_action: 'Bundle offers on top items',
            expected_impact: 'Maximize share of wallet during peak season.',
            confidence: 85,
            products: seasonalTop
        });
    }

    return cards;
}
