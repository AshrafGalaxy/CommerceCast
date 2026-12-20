/**
 * @fileoverview Statistical time-series, intermittent demand, conformal interval, and backtesting engines.
 */

export type LocalForecastModel = 'ses' | 'des' | 'holt-winters' | 'croston-sba';

export type ConformalForecastResult = {
  forecast: number[];
  lower: number[];
  upper: number[];
};

export type LocalComparisonModelResult = {
  metrics: {
    mae: number;
    rmse: number;
    mape: number;
  };
  forecast: number[];
  error?: string;
};

/**
 * Simple Exponential Smoothing (SES).
 */
export function simpleExponentialSmoothing(
  data: number[],
  horizon: number,
  alpha: number = 0.5
): number[] {
  if (data.length === 0) {
    return new Array(horizon).fill(0);
  }

  let smoothed = data[0];
  for (let i = 1; i < data.length; i++) {
    smoothed = alpha * data[i] + (1 - alpha) * smoothed;
  }

  return Array.from({ length: horizon }, () => Math.max(0, smoothed));
}

/**
 * Double Exponential Smoothing (Holt's Linear Trend Method).
 */
export function doubleExponentialSmoothing(
  data: number[],
  horizon: number,
  alpha: number = 0.45,
  beta: number = 0.25
): number[] {
  if (data.length < 2) {
    const val = data.length === 1 ? Math.max(0, data[0]) : 0;
    return new Array(horizon).fill(val);
  }

  let level = data[0];
  let trend = data[1] - data[0];

  for (let i = 1; i < data.length; i++) {
    const lastLevel = level;
    level = alpha * data[i] + (1 - alpha) * (lastLevel + trend);
    trend = beta * (level - lastLevel) + (1 - beta) * trend;
  }

  const forecast: number[] = [];
  for (let i = 1; i <= horizon; i++) {
    forecast.push(Math.max(0, level + i * trend));
  }
  return forecast;
}

/**
 * Additive Seasonal Holt-Winters (level + trend + weekly/seasonal component).
 */
export function seasonalHoltWinters(
  data: number[],
  horizon: number,
  seasonLength: number = 7,
  alpha: number = 0.35,
  beta: number = 0.15,
  gamma: number = 0.3
): number[] {
  if (data.length < seasonLength * 2) {
    return doubleExponentialSmoothing(data, horizon);
  }

  // Initialize level as mean of first season, trend as avg slope between first 2 seasons
  const firstSeasonAvg =
    data.slice(0, seasonLength).reduce((a, b) => a + b, 0) / seasonLength;
  const secondSeasonAvg =
    data.slice(seasonLength, seasonLength * 2).reduce((a, b) => a + b, 0) / seasonLength;

  let level = firstSeasonAvg;
  let trend = (secondSeasonAvg - firstSeasonAvg) / seasonLength;
  const seasonal = data.slice(0, seasonLength).map((v) => v - firstSeasonAvg);

  for (let i = seasonLength; i < data.length; i++) {
    const sIdx = i % seasonLength;
    const prevLevel = level;
    const prevSeasonal = seasonal[sIdx];

    level = alpha * (data[i] - prevSeasonal) + (1 - alpha) * (prevLevel + trend);
    trend = beta * (level - prevLevel) + (1 - beta) * trend;
    seasonal[sIdx] = gamma * (data[i] - level) + (1 - gamma) * prevSeasonal;
  }

  const forecast: number[] = [];
  for (let h = 1; h <= horizon; h++) {
    const sIdx = (data.length + h - 1) % seasonLength;
    forecast.push(Math.max(0, level + h * trend + seasonal[sIdx]));
  }
  return forecast;
}

/**
 * Croston's Syntetos-Boylan Approximation (SBA) for intermittent/sparse SKU demand.
 */
export function crostonSba(
  data: number[],
  horizon: number,
  alpha: number = 0.2
): number[] {
  if (data.length === 0) return new Array(horizon).fill(0);

  const nonZero = data.filter((v) => v > 0);
  if (nonZero.length === 0) return new Array(horizon).fill(0);
  if (nonZero.length === data.length) {
    // No intermittency: fallback cleanly to DES
    return doubleExponentialSmoothing(data, horizon);
  }

  let z = nonZero[0]; // smoothed non-zero demand size
  let p = 1; // smoothed inter-demand interval
  let periodsSinceLast = 1;

  for (let i = 1; i < data.length; i++) {
    if (data[i] > 0) {
      z = alpha * data[i] + (1 - alpha) * z;
      p = alpha * periodsSinceLast + (1 - alpha) * p;
      periodsSinceLast = 1;
    } else {
      periodsSinceLast += 1;
    }
  }

  // Syntetos-Boylan bias correction factor: (1 - alpha / 2)
  const rate = p > 0 ? (1 - alpha / 2) * (z / p) : z;
  const safeRate = Math.max(0, rate);
  return Array.from({ length: horizon }, () => safeRate);
}

export function runLocalModel(
  data: number[],
  model: LocalForecastModel,
  horizon: number
): number[] {
  switch (model) {
    case 'ses':
      return simpleExponentialSmoothing(data, horizon);
    case 'des':
      return doubleExponentialSmoothing(data, horizon);
    case 'croston-sba':
      return crostonSba(data, horizon);
    case 'holt-winters':
    default:
      return seasonalHoltWinters(data, horizon);
  }
}

/**
 * Split Conformal Prediction intervals (P10-P90) calibrated on holdout absolute residuals.
 */
export function conformalIntervalForecast(
  data: number[],
  model: LocalForecastModel,
  horizon: number
): ConformalForecastResult {
  const forecast = runLocalModel(data, model, horizon);
  if (data.length < 6) {
    return {
      forecast,
      lower: forecast.map((y) => Math.max(0, Math.round(y * 0.8))),
      upper: forecast.map((y) => Math.round(y * 1.2)),
    };
  }

  const calSize = Math.max(3, Math.min(14, Math.floor(data.length * 0.25)));
  const train = data.slice(0, data.length - calSize);
  const cal = data.slice(data.length - calSize);
  const calPreds = runLocalModel(train, model, calSize);

  const absResiduals = cal
    .map((actual, idx) => Math.abs(actual - (calPreds[idx] ?? actual)))
    .sort((a, b) => a - b);

  // Finite-sample 80% conformal quantile (P10-P90 bounds)
  const qIndex = Math.min(
    absResiduals.length - 1,
    Math.ceil(0.8 * (absResiduals.length + 1)) - 1
  );
  const baseRadius = absResiduals[Math.max(0, qIndex)] || Math.max(1, forecast[0] * 0.12);

  const lower: number[] = [];
  const upper: number[] = [];
  forecast.forEach((y, idx) => {
    // Gently widen uncertainty over horizon steps
    const stepScale = 1 + 0.015 * idx;
    const margin = baseRadius * stepScale;
    lower.push(Math.max(0, Math.round(y - margin)));
    upper.push(Math.max(0, Math.round(y + margin)));
  });

  return {
    forecast: forecast.map((y) => Math.max(0, Math.round(y))),
    lower,
    upper,
  };
}

function computeAccuracyMetrics(actuals: number[], preds: number[]) {
  const n = Math.min(actuals.length, preds.length);
  if (n === 0) return { mae: 0, rmse: 0, mape: 0 };

  let absSum = 0;
  let sqSum = 0;
  let actualSum = 0;

  for (let i = 0; i < n; i++) {
    const err = Math.abs(actuals[i] - preds[i]);
    absSum += err;
    sqSum += err * err;
    actualSum += Math.abs(actuals[i]);
  }

  const mae = absSum / n;
  const rmse = Math.sqrt(sqSum / n);
  // Weighted MAPE (WMAPE) avoids division by zero on intermittent days
  const mape = actualSum > 0 ? (absSum / actualSum) * 100 : 0;

  return {
    mae: Number(mae.toFixed(2)),
    rmse: Number(rmse.toFixed(2)),
    mape: Number(mape.toFixed(2)),
  };
}

const BACKTEST_MAP: Record<string, LocalForecastModel> = {
  prophet: 'holt-winters',
  arima: 'des',
  xgboost: 'holt-winters',
  ses: 'ses',
  des: 'des',
  'holt-winters': 'holt-winters',
  'croston-sba': 'croston-sba',
};

/**
 * In-browser walk-forward holdout backtest across selected models (fallback when Python ML API is offline).
 */
export function backtestLocalModels(
  series: number[],
  dates: string[],
  modelIds: string[],
  holdoutPeriods?: number
): {
  dates: string[];
  actuals: number[];
  models: Record<string, LocalComparisonModelResult>;
} {
  const holdout = Math.max(
    3,
    Math.min(14, holdoutPeriods ?? Math.floor(series.length * 0.25))
  );
  const splitIdx = Math.max(2, series.length - holdout);
  const train = series.slice(0, splitIdx);
  const actuals = series.slice(splitIdx);
  const testDates = dates.slice(splitIdx);

  const modelsOut: Record<string, LocalComparisonModelResult> = {};
  const singleModels = modelIds.filter((m) => m !== 'ensemble');

  for (const id of singleModels) {
    const localKey = BACKTEST_MAP[id] || 'des';
    // Give xgboost-equivalent lag/seasonal blend slight dampening vs pure holt-winters
    let forecast = runLocalModel(train, localKey, actuals.length);
    if (id === 'xgboost') {
      const des = runLocalModel(train, 'des', actuals.length);
      forecast = forecast.map((v, i) => 0.65 * v + 0.35 * des[i]);
    }
    const rounded = forecast.map((v) => Math.max(0, Math.round(v)));
    modelsOut[id] = {
      metrics: computeAccuracyMetrics(actuals, rounded),
      forecast: rounded,
    };
  }

  if (modelIds.includes('ensemble')) {
    const pool = Object.values(modelsOut);
    if (pool.length === 0) {
      const hw = runLocalModel(train, 'holt-winters', actuals.length);
      const des = runLocalModel(train, 'des', actuals.length);
      const avg = hw.map((v, i) => Math.max(0, Math.round(0.6 * v + 0.4 * des[i])));
      modelsOut.ensemble = {
        metrics: computeAccuracyMetrics(actuals, avg),
        forecast: avg,
      };
    } else {
      // Inverse-WMAPE weighted ensemble
      const weights = pool.map((m) => 1 / Math.max(0.5, m.metrics.mape));
      const weightSum = weights.reduce((a, b) => a + b, 0);
      const blended = actuals.map((_, i) => {
        const val = pool.reduce((acc, m, idx) => acc + m.forecast[i] * weights[idx], 0) / weightSum;
        return Math.max(0, Math.round(val));
      });
      modelsOut.ensemble = {
        metrics: computeAccuracyMetrics(actuals, blended),
        forecast: blended,
      };
    }
  }

  return {
    dates: testDates,
    actuals,
    models: modelsOut,
  };
}

/**
 * Picks the best-performing local statistical model by lowest holdout WMAPE.
 */
export function pickBestLocalModel(
  series: number[],
  dates: string[]
): { model: LocalForecastModel; wmape: number } {
  const zeroRatio = series.length > 0 ? series.filter((v) => v <= 0).length / series.length : 0;
  const candidates: LocalForecastModel[] =
    zeroRatio >= 0.25
      ? ['croston-sba', 'holt-winters', 'des', 'ses']
      : ['holt-winters', 'des', 'ses'];

  const backtest = backtestLocalModels(series, dates, candidates);
  let bestModel: LocalForecastModel = candidates[0];
  let bestWmape = Number.POSITIVE_INFINITY;

  for (const cand of candidates) {
    const res = backtest.models[cand];
    if (res && res.metrics.mape < bestWmape) {
      bestWmape = res.metrics.mape;
      bestModel = cand;
    }
  }

  return { model: bestModel, wmape: Number.isFinite(bestWmape) ? bestWmape : 0 };
}
