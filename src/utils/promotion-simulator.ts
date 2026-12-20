export type SimulationProductInput = {
  id: string;
  price: number;
  unit_cost?: number;
  baseline_daily_sales: number;
};

export type SimulationInput = {
  products: SimulationProductInput[];
  discount_percent: number;
  discount_type?: 'percentage' | 'fixed';
  discount_amount?: number;
  duration_days: number;
  elasticity?: number; // Price Elasticity magnitude (e.g., 1.2 inelastic, 2.0 moderate, 2.8 elastic)
  ad_spend?: number;
  default_margin_percent?: number; // Fallback only when unit_cost is missing
  data_quality?: {
    historyDays: number;
    hasUnitCost: boolean;
    hasPromoHistory: boolean;
  };
};

export type SimulationOutput = {
  baseline_revenue: number;
  baseline_profit: number;
  projected_revenue: { min: number; max: number };
  projected_units: { min: number; max: number };
  cost_of_discount: number;
  ad_spend: number;
  gross_margin_percent: number;
  effective_discount_percent: number;
  break_even_lift_percent: number | null; // null when discount >= margin (impossible to break even)
  projected_lift_percent: number;
  incremental_profit: { min: number; max: number };
  net_profit_impact: { min: number; max: number };
  margin_warning: boolean;
  roi: number;
  confidence: number;
};

export function simulatePromotion(input: SimulationInput): SimulationOutput {
  const {
    products,
    discount_percent,
    discount_type = 'percentage',
    discount_amount,
    duration_days,
    elasticity = 2.0,
    ad_spend = 0,
    default_margin_percent = 40,
    data_quality,
  } = input;

  let total_baseline_revenue = 0;
  let total_baseline_cogs = 0;
  let total_baseline_units = 0;
  let total_projected_revenue_min = 0;
  let total_projected_revenue_max = 0;
  let total_projected_cogs_min = 0;
  let total_projected_cogs_max = 0;
  let total_projected_units_min = 0;
  let total_projected_units_max = 0;
  let total_cost_of_discount = 0;
  let weighted_discount_rev = 0;

  products.forEach((p) => {
    const safePrice = Math.max(0.01, p.price);
    const unitCost =
      p.unit_cost !== undefined && Number.isFinite(p.unit_cost) && p.unit_cost >= 0
        ? p.unit_cost
        : safePrice * (1 - default_margin_percent / 100);

    const fixedDrop = Math.min(safePrice, Math.max(0, discount_amount ?? discount_percent));
    const price_drop_percent =
      discount_type === 'fixed'
        ? fixedDrop / safePrice
        : Math.min(1, Math.max(0, discount_percent / 100));

    const lift_percent = elasticity * price_drop_percent;
    const lift_min = lift_percent * 0.8;
    const lift_max = lift_percent * 1.2;

    const baseline_units = Math.max(0, p.baseline_daily_sales) * duration_days;
    const baseline_rev = baseline_units * safePrice;
    const baseline_cogs = baseline_units * unitCost;

    const units_min = baseline_units * (1 + lift_min);
    const units_max = baseline_units * (1 + lift_max);

    const discounted_price = Math.max(0, safePrice * (1 - price_drop_percent));
    const rev_min = units_min * discounted_price;
    const rev_max = units_max * discounted_price;

    const cogs_min = units_min * unitCost;
    const cogs_max = units_max * unitCost;

    const avg_units = (units_min + units_max) / 2;
    const avg_discount_cost = (safePrice - discounted_price) * avg_units;

    total_baseline_revenue += baseline_rev;
    total_baseline_cogs += baseline_cogs;
    total_baseline_units += baseline_units;
    total_projected_revenue_min += rev_min;
    total_projected_revenue_max += rev_max;
    total_projected_cogs_min += cogs_min;
    total_projected_cogs_max += cogs_max;
    total_projected_units_min += units_min;
    total_projected_units_max += units_max;
    total_cost_of_discount += avg_discount_cost;
    weighted_discount_rev += baseline_rev * price_drop_percent;
  });

  const baseline_profit = total_baseline_revenue - total_baseline_cogs;
  const gross_margin_percent =
    total_baseline_revenue > 0
      ? ((total_baseline_revenue - total_baseline_cogs) / total_baseline_revenue) * 100
      : default_margin_percent;

  const effective_discount_percent =
    total_baseline_revenue > 0
      ? (weighted_discount_rev / total_baseline_revenue) * 100
      : discount_type === 'percentage'
        ? discount_percent
        : 0;

  // Break-even volume lift = D / (M - D) * 100
  const break_even_lift_percent =
    effective_discount_percent <= 0
      ? 0
      : gross_margin_percent > effective_discount_percent
        ? (effective_discount_percent / (gross_margin_percent - effective_discount_percent)) * 100
        : null;

  const promo_profit_min = total_projected_revenue_min - total_projected_cogs_min - ad_spend;
  const promo_profit_max = total_projected_revenue_max - total_projected_cogs_max - ad_spend;

  const incremental_min = promo_profit_min - baseline_profit;
  const incremental_max = promo_profit_max - baseline_profit;
  const avg_incremental = (incremental_min + incremental_max) / 2;

  const total_promo_cost = total_cost_of_discount + ad_spend;
  const roi = total_promo_cost > 0 ? avg_incremental / total_promo_cost : 0;

  const avg_projected_units = (total_projected_units_min + total_projected_units_max) / 2;
  const projected_lift_percent =
    total_baseline_units > 0
      ? Math.round(((avg_projected_units - total_baseline_units) / total_baseline_units) * 100)
      : Math.round(
          elasticity * (discount_type === 'percentage' ? discount_percent / 100 : effective_discount_percent / 100) * 100
        );
  const margin_warning =
    effective_discount_percent > 0 &&
    (break_even_lift_percent === null || incremental_max <= 0 || projected_lift_percent < break_even_lift_percent);

  // Data-backed confidence score (45 to 95)
  let confidence = 45;
  if (data_quality) {
    if (data_quality.historyDays >= 60) confidence += 22;
    else if (data_quality.historyDays >= 30) confidence += 14;
    else if (data_quality.historyDays >= 14) confidence += 8;

    if (data_quality.hasUnitCost) confidence += 15;
    if (data_quality.hasPromoHistory) confidence += 13;
  } else {
    confidence = 60;
  }

  return {
    baseline_revenue: Math.round(total_baseline_revenue),
    baseline_profit: Math.round(baseline_profit),
    projected_revenue: {
      min: Math.round(total_projected_revenue_min),
      max: Math.round(total_projected_revenue_max),
    },
    projected_units: {
      min: Math.round(total_projected_units_min),
      max: Math.round(total_projected_units_max),
    },
    cost_of_discount: Math.round(total_cost_of_discount),
    ad_spend: Math.round(ad_spend),
    gross_margin_percent: Number(gross_margin_percent.toFixed(1)),
    break_even_lift_percent:
      break_even_lift_percent !== null ? Number(break_even_lift_percent.toFixed(1)) : null,
    projected_lift_percent,
    incremental_profit: {
      min: Math.round(incremental_min),
      max: Math.round(incremental_max),
    },
    net_profit_impact: {
      min: Math.round(promo_profit_min),
      max: Math.round(promo_profit_max),
    },
    margin_warning,
    roi: parseFloat(roi.toFixed(2)),
    confidence: Math.min(95, confidence),
    effective_discount_percent: Number(effective_discount_percent.toFixed(1)),
  };
}
