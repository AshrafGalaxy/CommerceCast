import { describe, expect, it } from 'vitest';
import { cleanNumericValue, normalizeDateString, parseCommerceCsv } from '@/lib/csv-parser';
import { computeInventoryHealth } from '@/lib/inventory-health';
import { simulatePromotion } from '@/utils/promotion-simulator';
import {
  backtestLocalModels,
  conformalIntervalForecast,
  crostonSba,
  pickBestLocalModel,
} from '@/services/forecasting-service';

describe('csv-parser', () => {
  it('normalizes currency numbers and date formats', () => {
    expect(cleanNumericValue('$1,249.50')).toBe(1249.5);
    expect(cleanNumericValue('₹ 4,000')).toBe(4000);
    expect(normalizeDateString('2026-03-15')).toBe('2026-03-15');
    expect(normalizeDateString('03/15/2026')).toBe('2026-03-15');
  });

  it('parses aliased CSV headers and skips invalid rows', () => {
    const csv = [
      'order_date,sku,qty,amount,unit_cost',
      '2026-01-01,SKU-101,10,$500,20',
      '2026-01-02,SKU-102,5,$250,15',
      'not-a-date,SKU-103,4,$200,10',
    ].join('\n');

    const result = parseCommerceCsv(csv);
    expect(result.missingRequired).toEqual([]);
    expect(result.rows).toHaveLength(2);
    expect(result.skippedRows).toBe(1);
    expect(result.rows[0].product_id).toBe('SKU-101');
    expect(result.rows[0].sales).toBe(10);
    expect(result.rows[0].revenue).toBe(500);
  });
});

describe('inventory-health', () => {
  it('computes days of supply, stock status, and suggested reorder', () => {
    const rows = Array.from({ length: 10 }, (_, i) => ({
      date: `2026-01-${String(i + 1).padStart(2, '0')}`,
      product_id: 'SKU-LOW',
      sales: 10,
      revenue: 500,
      unit_cost: 20,
      stock_level: i === 9 ? 20 : 100,
      reorder_point: 30,
      product_category: 'Apparel',
    }));

    const health = computeInventoryHealth(rows, { targetCoverDays: 30 });
    expect(health).toHaveLength(1);
    expect(health[0].status).toBe('Low Stock');
    expect(health[0].daily_sales_velocity).toBe(10);
    expect(health[0].days_supply).toBe(2);
    expect(health[0].suggested_reorder).toBe(280);
  });
});

describe('promotion-simulator', () => {
  it('computes break-even lift, net profit impact, and flags margin-eroding discounts', () => {
    const healthy = simulatePromotion({
      products: [{ id: 'SKU-1', price: 100, unit_cost: 30, baseline_daily_sales: 10 }],
      discount_percent: 10,
      duration_days: 14,
      elasticity: 2.5,
      ad_spend: 0,
    });

    expect(healthy.margin_warning).toBe(false);
    expect(healthy.break_even_lift_percent).not.toBeNull();
    expect(healthy.projected_revenue.max).toBeGreaterThanOrEqual(healthy.projected_revenue.min);

    const eroding = simulatePromotion({
      products: [{ id: 'SKU-1', price: 100, unit_cost: 70, baseline_daily_sales: 10 }],
      discount_percent: 35,
      duration_days: 7,
      elasticity: 2.0,
    });

    expect(eroding.margin_warning).toBe(true);
    expect(eroding.break_even_lift_percent).toBeNull();
  });
});

describe('forecasting-service', () => {
  it('produces non-negative conformal intervals with lower <= forecast <= upper', () => {
    const history = Array.from({ length: 30 }, (_, i) => 40 + (i % 7) * 3);
    const result = conformalIntervalForecast(history, 'holt-winters', 7);

    expect(result.forecast).toHaveLength(7);
    expect(result.lower).toHaveLength(7);
    expect(result.upper).toHaveLength(7);
    result.forecast.forEach((p, idx) => {
      expect(p).toBeGreaterThanOrEqual(0);
      expect(result.lower[idx]).toBeLessThanOrEqual(p);
      expect(result.upper[idx]).toBeGreaterThanOrEqual(p);
    });
  });

  it('handles intermittent demand with Croston SBA and ranks local models', () => {
    const intermittent = [0, 0, 8, 0, 0, 0, 6, 0, 0, 10, 0, 0, 7, 0, 0];
    const croston = crostonSba(intermittent, 5);
    expect(croston).toHaveLength(5);
    expect(croston.every((v) => v > 0)).toBe(true);

    const series = Array.from({ length: 28 }, (_, i) => 20 + Math.sin(i / 2) * 4);
    const dates = Array.from({ length: 28 }, (_, i) => `2026-01-${String(i + 1).padStart(2, '0')}`);
    const backtest = backtestLocalModels(series, dates, ['holt-winters', 'des', 'ses'], 7);
    expect(Object.keys(backtest.models).length).toBeGreaterThan(0);

    const best = pickBestLocalModel(series, dates);
    expect(['holt-winters', 'des', 'ses']).toContain(best.model);
  });
});
