import type { CanonicalSalesRow } from '@/lib/csv-parser';

export const OVERSTOCK_DAYS_THRESHOLD = 60;

export type SkuHealthStatus = 'In Stock' | 'Low Stock' | 'Out of Stock';

export type SkuHealthItem = {
  product_id: string;
  category: string;
  subcategory: string;
  stock_level: number;
  reorder_point: number;
  unit_cost: number;
  stock_value: number;
  total_sales_window: number;
  daily_sales_velocity: number;
  days_supply: number;
  forecasted_demand_30d: number;
  suggested_reorder: number;
  status: SkuHealthStatus;
  is_overstocked: boolean;
  stock_to_sales_ratio: number;
  observed_span_days: number;
};

const parseUtcDateMs = (ymd: string): number => {
  const parts = ymd.split('-').map(Number);
  if (parts.length === 3 && parts[0] && parts[1] && parts[2]) {
    return Date.UTC(parts[0], parts[1] - 1, parts[2]);
  }
  const t = new Date(ymd).getTime();
  return Number.isNaN(t) ? 0 : t;
};

export function isSkuOverstocked({
  stock,
  reorder,
  daysSupply,
}: {
  stock: number;
  reorder: number;
  daysSupply: number;
}): boolean {
  if (stock <= 0) return false;
  if (Number.isFinite(daysSupply) && daysSupply < 999) {
    return daysSupply > OVERSTOCK_DAYS_THRESHOLD;
  }
  return stock > reorder * 4;
}

export function computeInventoryHealth(
  rows: CanonicalSalesRow[],
  options?: {
    targetCoverDays?: number;
    forecastTotal30d?: number;
    useForecastShare?: boolean;
  }
): SkuHealthItem[] {
  if (!rows || rows.length === 0) return [];

  const targetCoverDays = options?.targetCoverDays ?? 30;
  const forecastTotal30d = options?.forecastTotal30d ?? 0;
  const useForecastShare = Boolean(options?.useForecastShare && forecastTotal30d > 0);

  let maxDate = 0;
  let minDate = Number.POSITIVE_INFINITY;
  rows.forEach((row) => {
    const t = parseUtcDateMs(row.date);
    if (t > 0) {
      if (t > maxDate) maxDate = t;
      if (t < minDate) minDate = t;
    }
  });

  const ninetyDaysAgoMs = maxDate > 0 ? maxDate - 89 * 86400000 : 0;
  const windowStart = Math.max(ninetyDaysAgoMs, Number.isFinite(minDate) ? minDate : 0);
  const observedSpanDays =
    maxDate > windowStart
      ? Math.max(1, Math.min(90, Math.round((maxDate - windowStart) / 86400000) + 1))
      : 1;

  const productMap = new Map<
    string,
    {
      stock: number;
      reorder: number;
      cost: number;
      cat: string;
      subcat: string;
      sales_window: number;
      revenue_window: number;
      latest_date: number;
    }
  >();

  rows.forEach((row) => {
    const pid = row.product_id;
    if (!pid) return;

    const date = parseUtcDateMs(row.date);
    const sales = Number(row.sales) || 0;
    const revenue = Number(row.revenue) || 0;

    const current = productMap.get(pid) || {
      stock: 0,
      reorder: 30,
      cost: 0,
      cat: 'Uncategorized',
      subcat: '',
      sales_window: 0,
      revenue_window: 0,
      latest_date: 0,
    };

    if (date >= current.latest_date) {
      if (row.stock_level !== undefined) current.stock = row.stock_level;
      if (row.reorder_point !== undefined) current.reorder = row.reorder_point;
      if (row.unit_cost !== undefined) current.cost = row.unit_cost;
      if (row.product_category) current.cat = row.product_category;
      if (row.product_sub_category) current.subcat = row.product_sub_category;
      current.latest_date = date;
    }

    if (date >= ninetyDaysAgoMs) {
      current.sales_window += sales;
      current.revenue_window += revenue;
    }

    productMap.set(pid, current);
  });

  const totalWindowSales = Array.from(productMap.values()).reduce(
    (sum, p) => sum + p.sales_window,
    0
  );

  return Array.from(productMap.entries()).map(([pid, data]) => {
    const dailySales = data.sales_window / observedSpanDays;
    const share = totalWindowSales > 0 ? data.sales_window / totalWindowSales : 0;
    const forecastedDemand30d = useForecastShare
      ? Math.round(forecastTotal30d * share)
      : Math.round(dailySales * 30);

    const effectiveDailyDemand = useForecastShare
      ? forecastedDemand30d / 30
      : dailySales;

    const daysSupply =
      effectiveDailyDemand > 0 ? data.stock / effectiveDailyDemand : data.stock > 0 ? 999 : 0;

    const isOverstocked = isSkuOverstocked({
      stock: data.stock,
      reorder: data.reorder,
      daysSupply,
    });

    const stockValue = data.stock * data.cost;
    const ratio = data.revenue_window > 0 ? stockValue / data.revenue_window : 0;

    let status: SkuHealthStatus = 'In Stock';
    if (data.stock <= 0) status = 'Out of Stock';
    else if (data.stock <= data.reorder) status = 'Low Stock';

    const targetUnits = Math.ceil(effectiveDailyDemand * targetCoverDays);
    const suggestedReorder =
      status === 'Out of Stock' || status === 'Low Stock'
        ? Math.max(Math.max(1, data.reorder - data.stock), targetUnits - data.stock)
        : 0;

    return {
      product_id: pid,
      category: data.cat,
      subcategory: data.subcat,
      stock_level: data.stock,
      reorder_point: data.reorder,
      unit_cost: data.cost,
      stock_value: stockValue,
      total_sales_window: data.sales_window,
      daily_sales_velocity: Number(dailySales.toFixed(2)),
      days_supply: Number(daysSupply.toFixed(1)),
      forecasted_demand_30d: forecastedDemand30d,
      suggested_reorder: Math.max(0, suggestedReorder),
      status,
      is_overstocked: isOverstocked,
      stock_to_sales_ratio: ratio,
      observed_span_days: observedSpanDays,
    };
  });
}
