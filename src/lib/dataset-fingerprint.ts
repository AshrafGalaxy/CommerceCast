export type StoredForecastPayload = {
  forecastData?: string;
  scope?: 'all' | 'filtered' | { sku?: string; category?: string; region?: string };
  datasetKey?: string;
};

/**
 * Computes a lightweight deterministic fingerprint for the active dataset
 * so downstream pages can detect when a forecast belongs to a different CSV.
 */
export function computeDatasetKey(rows: Array<{ date?: string }>): string {
  if (!rows || rows.length === 0) return '';
  let minDate = '';
  let maxDate = '';
  for (const row of rows) {
    const d = row.date?.trim();
    if (!d) continue;
    if (!minDate || d < minDate) minDate = d;
    if (!maxDate || d > maxDate) maxDate = d;
  }
  return `${rows.length}:${minDate}:${maxDate}`;
}

export function isForecastAggregateScope(scope: StoredForecastPayload['scope']): boolean {
  if (!scope) return true;
  if (typeof scope === 'string') return scope === 'all';
  return (
    (!scope.sku || scope.sku === 'all') &&
    (!scope.category || scope.category === 'all') &&
    (!scope.region || scope.region === 'all')
  );
}

export function isForecastValidForDataset(
  forecast: StoredForecastPayload | null | undefined,
  currentDatasetKey: string,
  options?: { requireAggregate?: boolean }
): boolean {
  if (!forecast?.forecastData?.trim()) return false;
  if (forecast.datasetKey && currentDatasetKey && forecast.datasetKey !== currentDatasetKey) {
    return false;
  }
  if (options?.requireAggregate && !isForecastAggregateScope(forecast.scope)) {
    return false;
  }
  return true;
}
