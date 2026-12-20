'use client';

import { useState, useEffect, useMemo } from 'react';
import {
  AreaChart,
  Bot,
  Check,
  Loader2,
  Wand2,
  Download,
  TrendingUp,
  Calendar,
  Activity,
  Award,
} from 'lucide-react';
import {
  recommendModel,
  type ForecastModel,
} from '@/ai/flows/ai-powered-demand-forecasting';
import { getPythonForecast, compareModels, type ComparisonResult } from '@/actions/forecast';
import {
  backtestLocalModels,
  conformalIntervalForecast,
  pickBestLocalModel,
  type LocalForecastModel,
} from '@/services/forecasting-service';
import { useToast } from '@/hooks/use-toast';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
  Area,
  ComposedChart,
  Line,
  LineChart,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { ChartContainer, ChartTooltipContent } from '@/components/ui/chart';
import useLocalStorage from '@/hooks/use-local-storage';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { addDays, format } from 'date-fns';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { DatasetEmptyState, buildDemoSalesStorage } from '@/components/dataset-empty-state';
import { ForecastingSkeleton } from '@/components/page-skeletons';
import { parseCommerceCsv } from '@/lib/csv-parser';
import { computeDatasetKey } from '@/lib/dataset-fingerprint';
import { cn } from '@/lib/utils';

type EngineModelId =
  | 'auto'
  | 'prophet-python'
  | 'xgboost-python'
  | 'arima-python'
  | 'ensemble'
  | 'holt-winters'
  | 'croston-sba'
  | 'des'
  | 'ses';

type SalesRecord = {
  date: string;
  sales?: number;
  predicted_sales?: number;
  yhat_lower?: number;
  yhat_upper?: number;
  quantity?: number;
  region?: string;
  product_category?: string;
  product_id?: string;
  [key: string]: unknown;
};

type SalesDataStorage = {
  currentData: string;
  history: unknown[];
};

type ForecastDataStorage = {
  forecastData: string;
  scope?: 'all' | 'filtered';
  datasetKey?: string;
};

type ChartPoint = {
  date: string;
  sales?: number;
  predicted_sales?: number;
  yhat_lower?: number;
  yhat_upper?: number;
  confidenceRange?: [number, number];
};

const COMPARISON_OPTIONS = [
  { id: 'prophet', label: 'Prophet', hint: 'Weekly & holiday seasonality' },
  { id: 'arima', label: 'ARIMA', hint: 'Autoregressive trend' },
  { id: 'xgboost', label: 'XGBoost', hint: 'Lag & calendar features' },
  { id: 'ensemble', label: 'Weighted Ensemble', hint: '1 / WMAPE blend' },
] as const;

const SETTINGS_TO_ENGINE_MAP: Record<string, EngineModelId> = {
  dynamic: 'auto',
  auto: 'auto',
  prophet: 'prophet-python',
  'prophet-python': 'prophet-python',
  xgboost: 'xgboost-python',
  'xgboost-python': 'xgboost-python',
  arima: 'arima-python',
  'arima-python': 'arima-python',
  holtwinters: 'holt-winters',
  'holt-winters': 'holt-winters',
  'croston-sba': 'croston-sba',
  ensemble: 'ensemble',
  des: 'des',
  ses: 'ses',
};

const parseYmdLocal = (ymd: string): Date => {
  const [y, m, d] = ymd.split('-').map(Number);
  if (!y || !m || !d) return new Date(ymd);
  return new Date(y, m - 1, d);
};

function parseCsvToJson(csv: string): SalesRecord[] {
  const { rows } = parseCommerceCsv(csv);
  return rows.map((row) => ({
    date: row.date,
    sales: row.sales,
    quantity: row.sales,
    product_id: row.product_id,
    product_category: row.product_category,
    region: row.region,
  }));
}

function aggregateData(data: SalesRecord[], periodInDays: number): SalesRecord[] {
  const dailyMap = new Map<string, number>();
  let minDateStr = '';
  let maxDateStr = '';

  data.forEach((record) => {
    if (!record.date) return;
    const d = parseYmdLocal(record.date);
    if (isNaN(d.getTime())) return;
    const key = format(d, 'yyyy-MM-dd');
    dailyMap.set(key, (dailyMap.get(key) ?? 0) + (Number(record.sales ?? record.quantity ?? 0) || 0));
    if (!minDateStr || key < minDateStr) minDateStr = key;
    if (!maxDateStr || key > maxDateStr) maxDateStr = key;
  });

  if (!minDateStr || !maxDateStr) return [];

  const minDate = parseYmdLocal(minDateStr);
  const maxDate = parseYmdLocal(maxDateStr);

  if (periodInDays <= 1) {
    const filled: SalesRecord[] = [];
    for (let cur = minDate; cur <= maxDate; cur = addDays(cur, 1)) {
      const key = format(cur, 'yyyy-MM-dd');
      filled.push({ date: key, sales: dailyMap.get(key) ?? 0 });
    }
    return filled;
  }

  const totalDays = Math.max(0, Math.round((maxDate.getTime() - minDate.getTime()) / 86400000));
  const maxBucket = Math.floor(totalDays / periodInDays);
  const buckets = new Map<number, number>();

  dailyMap.forEach((sales, key) => {
    const d = parseYmdLocal(key);
    const dayDiff = Math.max(0, Math.round((d.getTime() - minDate.getTime()) / 86400000));
    const idx = Math.floor(dayDiff / periodInDays);
    buckets.set(idx, (buckets.get(idx) ?? 0) + sales);
  });

  const aggregated: SalesRecord[] = [];
  const trailingDays = (totalDays % periodInDays) + 1;
  const effectiveMaxBucket =
    maxBucket >= 2 && trailingDays < periodInDays ? maxBucket - 1 : maxBucket;

  for (let idx = 0; idx <= effectiveMaxBucket; idx++) {
    const bucketDate = format(addDays(minDate, idx * periodInDays), 'yyyy-MM-dd');
    aggregated.push({ date: bucketDate, sales: buckets.get(idx) ?? 0 });
  }
  return aggregated;
}

function Markdown({ content }: { content: string }) {
  if (!content) return null;
  const processLists = (text: string) => {
    const lines = text.split('\n');
    let html = '';
    let inList = false;
    for (const line of lines) {
      const isListItem = line.trim().startsWith('- ') || line.trim().startsWith('* ');
      if (isListItem) {
        if (!inList) {
          html += '<ul class="list-disc pl-5 space-y-1">';
          inList = true;
        }
        html += `<li>${line.trim().substring(2)}</li>`;
      } else {
        if (inList) {
          html += '</ul>';
          inList = false;
        }
        if (line.trim()) {
          html += `<p>${line}</p>`;
        }
      }
    }
    if (inList) html += '</ul>';
    return html;
  };

  const escapeHtml = (raw: string) =>
    raw
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  let html = processLists(escapeHtml(content));
  html = html.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>').replace(/\*(.*?)\*/g, '<em>$1</em>');

  return <div className="prose prose-sm max-w-none text-muted-foreground" dangerouslySetInnerHTML={{ __html: html }} />;
}

export default function ForecastingPage() {
  const { toast } = useToast();
  const [salesStorage, setSalesStorage, isSalesHydrated] = useLocalStorage<SalesDataStorage>('sales-data', { currentData: '', history: [] });
  const [, setForecastStorage] = useLocalStorage<ForecastDataStorage>('forecast-data', { forecastData: '' });

  const allData = useMemo(() => {
    if (!salesStorage.currentData) return [];
    return parseCsvToJson(salesStorage.currentData);
  }, [salesStorage.currentData]);
  const dataSourceStatus: 'empty' | 'synced' = allData.length > 0 ? 'synced' : 'empty';

  const handleLoadDemoDataset = () => {
    const { currentData, history, recordCount } = buildDemoSalesStorage(
      (salesStorage?.history || []) as Array<{ fileName: string; uploadDate: string; size: number; recordCount: number; data: string }>
    );
    setSalesStorage({ currentData, history });
    window.dispatchEvent(new Event('commercecast:data-updated'));
    toast({
      title: 'Demo Dataset Loaded',
      description: `Loaded ${recordCount} records across 4 SKUs for instant testing.`,
    });
  };

  const [forecastHorizon, setForecastHorizon] = useState(30);
  const [model, setModel] = useState<EngineModelId>('auto');
  const [aggregationPeriod, setAggregationPeriod] = useState(1);
  const [appliedHorizon, setAppliedHorizon] = useState(30);
  const [appliedAggregation, setAppliedAggregation] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [recommendationsText, setRecommendationsText] = useState<string | null>(null);
  const [engineUsedLabel, setEngineUsedLabel] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [horizonError, setHorizonError] = useState<string | null>(null);
  const [aggregationError, setAggregationError] = useState<string | null>(null);
  const [chartData, setChartData] = useState<ChartPoint[]>([]);

  const activeDatasetKey = useMemo(() => computeDatasetKey(allData), [allData]);
  const [outputScopeKey, setOutputScopeKey] = useState('');

  const [filterOverride, setFilterOverride] = useState<{
    datasetKey: string;
    region: string;
    category: string;
    sku: string;
  }>({ datasetKey: '', region: 'all', category: 'all', sku: 'all' });

  const regionFilter = filterOverride.datasetKey === activeDatasetKey ? filterOverride.region : 'all';
  const categoryFilter = filterOverride.datasetKey === activeDatasetKey ? filterOverride.category : 'all';
  const skuFilter = filterOverride.datasetKey === activeDatasetKey ? filterOverride.sku : 'all';
  const currentOutputKey = `${activeDatasetKey}|${regionFilter}|${categoryFilter}|${skuFilter}`;
  const isOutputCurrent = outputScopeKey === currentOutputKey;

  const setRegionFilter = (val: string) =>
    setFilterOverride({ datasetKey: activeDatasetKey, region: val, category: categoryFilter, sku: skuFilter });
  const setCategoryFilter = (val: string) =>
    setFilterOverride({ datasetKey: activeDatasetKey, region: regionFilter, category: val, sku: skuFilter });
  const setSkuFilter = (val: string) =>
    setFilterOverride({ datasetKey: activeDatasetKey, region: regionFilter, category: categoryFilter, sku: val });

  const [recommendedModel, setRecommendedModel] = useState<ForecastModel | null>(null);
  const [recommendationReason, setRecommendationReason] = useState<string | null>(null);
  const [isRecommending, setIsRecommending] = useState(false);

  // Comparison State
  const [selectedComparisonModels, setSelectedComparisonModels] = useState<string[]>(['prophet', 'arima', 'xgboost', 'ensemble']);
  const [isComparing, setIsComparing] = useState(false);
  const [comparisonResult, setComparisonResult] = useState<ComparisonResult | null>(null);
  const [comparisonSource, setComparisonSource] = useState<'python' | 'local' | null>(null);
  const [comparisonError, setComparisonError] = useState<string | null>(null);

  useEffect(() => {
    const syncTimer = window.setTimeout(() => {
      try {
        const raw = window.localStorage.getItem('commercecast-forecast-defaults');
        if (!raw) return;
        const parsed = JSON.parse(raw) as { horizon?: number; model?: string };
        if (typeof parsed.horizon === 'number' && parsed.horizon >= 1 && parsed.horizon <= 365) {
          setForecastHorizon(parsed.horizon);
        }
        if (parsed.model && SETTINGS_TO_ENGINE_MAP[parsed.model]) {
          setModel(SETTINGS_TO_ENGINE_MAP[parsed.model]);
        }
      } catch {
        // ignore malformed forecast defaults
      }
    }, 0);
    return () => window.clearTimeout(syncTimer);
  }, []);

  const filteredData = useMemo(() => {
    return allData.filter((d) => {
      if (regionFilter !== 'all' && d.region !== regionFilter) return false;
      if (categoryFilter !== 'all' && d.product_category !== categoryFilter) return false;
      if (skuFilter !== 'all' && d.product_id !== skuFilter) return false;
      return true;
    });
  }, [regionFilter, categoryFilter, skuFilter, allData]);

  const { regions, categories, skus } = useMemo(() => {
    const regionSet = new Set<string>();
    const categorySet = new Set<string>();
    const skuSet = new Set<string>();
    allData.forEach((d) => {
      if (d.region && d.region !== 'N/A') regionSet.add(d.region);
      if (d.product_category && d.product_category !== 'N/A') categorySet.add(d.product_category);
      if (d.product_id && d.product_id !== 'N/A') skuSet.add(String(d.product_id));
    });
    return {
      regions: ['all', ...Array.from(regionSet)],
      categories: ['all', ...Array.from(categorySet)],
      skus: ['all', ...Array.from(skuSet)],
    };
  }, [allData]);

  const forecastSummary = useMemo(() => {
    if (!isOutputCurrent) return null;
    const future = chartData.filter((d) => d.predicted_sales !== undefined);
    const historical = chartData.filter((d) => d.sales !== undefined);
    if (future.length === 0) return null;

    const totalProjected = future.reduce((acc, d) => acc + (d.predicted_sales || 0), 0);
    const avgDaily = totalProjected / Math.max(1, future.length * appliedAggregation);
    const peak = future.reduce((best, cur) =>
      (cur.predicted_sales || 0) > (best.predicted_sales || 0) ? cur : best
    );

    const recentWindow = historical.slice(-future.length);
    const recentAvg =
      recentWindow.length > 0
        ? recentWindow.reduce((a, b) => a + (b.sales || 0), 0) / recentWindow.length
        : 0;
    const futureAvgPeriod = totalProjected / future.length;
    const growthPct = recentAvg > 0 ? ((futureAvgPeriod - recentAvg) / recentAvg) * 100 : 0;

    return {
      totalProjected: Math.round(totalProjected),
      avgDaily: Math.round(avgDaily * 10) / 10,
      peakDate: peak.date,
      peakValue: Math.round(peak.predicted_sales || 0),
      growthPct,
    };
  }, [chartData, appliedAggregation, isOutputCurrent]);

  const handleRecommendModel = async () => {
    if (filteredData.length === 0) return;
    setIsRecommending(true);
    setRecommendedModel(null);
    setRecommendationReason(null);
    setError(null);
    try {
      const recommendation = await recommendModel({ dataSample: JSON.stringify(filteredData.slice(0, 50)) });
      setRecommendedModel(recommendation.recommendedModel);
      setRecommendationReason(recommendation.reasoning);
      const mapped = SETTINGS_TO_ENGINE_MAP[recommendation.recommendedModel];
      if (mapped) setModel(mapped);
    } catch {
      const aggregated = aggregateData(filteredData, aggregationPeriod);
      const series = aggregated.map((d) => Number(d.sales ?? 0));
      const dates = aggregated.map((d) => d.date);
      const best = pickBestLocalModel(series, dates);
      setModel(best.model);
      setRecommendationReason(
        `Local holdout backtest selected ${best.model.toUpperCase()} with ${best.wmape.toFixed(1)}% WMAPE.`
      );
      toast({
        title: 'Backtest Recommendation Ready',
        description: `Selected ${best.model.toUpperCase()} based on lowest holdout error (${best.wmape.toFixed(1)}% WMAPE).`,
      });
    } finally {
      setIsRecommending(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);
    setRecommendationsText(null);
    setEngineUsedLabel(null);
    setChartData([]);

    try {
      const dataForApi = aggregateData(filteredData, aggregationPeriod);
      const dailyDataForApi = aggregationPeriod > 1 ? aggregateData(filteredData, 1) : dataForApi;
      if (dataForApi.length === 0) {
        setError('Not enough data to generate a forecast with the current filters. Broaden your criteria.');
        setIsLoading(false);
        return;
      }

      const series = dataForApi.map((d) => Number(d.sales ?? d.quantity ?? 0));
      const dates = dataForApi.map((d) => d.date);
      const lastDateStr = dates[dates.length - 1] || format(new Date(), 'yyyy-MM-dd');
      const lastDate = parseYmdLocal(lastDateStr);
      const steps = Math.max(1, Math.ceil(forecastHorizon / aggregationPeriod));

      let futureRows: Array<{
        date: string;
        predicted_sales: number;
        yhat_lower: number;
        yhat_upper: number;
      }> = [];
      let summaryMarkdown = '';
      let usedLabel = '';

      const buildLocalConformalRows = (localModel: LocalForecastModel) => {
        const res = conformalIntervalForecast(series, localModel, steps);
        return res.forecast.map((yhat, idx) => ({
          date: format(addDays(lastDate, (idx + 1) * aggregationPeriod), 'yyyy-MM-dd'),
          predicted_sales: yhat,
          yhat_lower: res.lower[idx],
          yhat_upper: res.upper[idx],
        }));
      };

      const isPythonRequested =
        model === 'prophet-python' ||
        model === 'xgboost-python' ||
        model === 'arima-python' ||
        model === 'ensemble';

      if (isPythonRequested) {
        const backendModelName = model.replace('-python', '');
        try {
          const pythonResult = await getPythonForecast(backendModelName, dailyDataForApi, forecastHorizon);
          if (aggregationPeriod <= 1) {
            futureRows = pythonResult.map((d) => ({
              date: d.ds,
              predicted_sales: Math.max(0, Math.round(d.yhat)),
              yhat_lower: Math.max(0, Math.round(d.yhat_lower)),
              yhat_upper: Math.max(0, Math.round(d.yhat_upper)),
            }));
          } else {
            const grouped: typeof futureRows = [];
            for (let b = 0; b < steps; b++) {
              const slice = pythonResult.slice(b * aggregationPeriod, (b + 1) * aggregationPeriod);
              if (slice.length === 0) break;
              grouped.push({
                date: slice[0].ds,
                predicted_sales: Math.max(0, Math.round(slice.reduce((s, r) => s + r.yhat, 0))),
                yhat_lower: Math.max(0, Math.round(slice.reduce((s, r) => s + r.yhat_lower, 0))),
                yhat_upper: Math.max(0, Math.round(slice.reduce((s, r) => s + r.yhat_upper, 0))),
              });
            }
            futureRows = grouped;
          }
          usedLabel = `${backendModelName.toUpperCase()} (Python ML)`;
          summaryMarkdown = `Forecast generated using **${backendModelName.toUpperCase()}** with calibrated prediction intervals across **${steps}** horizon period(s).`;
        } catch {
          const fallbackLocal: LocalForecastModel =
            model === 'arima-python' ? 'des' : 'holt-winters';
          futureRows = buildLocalConformalRows(fallbackLocal);
          usedLabel = `${fallbackLocal.toUpperCase()} (Conformal Fallback)`;
          summaryMarkdown = `Generated using **${fallbackLocal.toUpperCase()}** with **Split Conformal P10–P90 intervals** calibrated from holdout residuals.`;
          toast({
            title: 'Local Conformal Forecast Ready',
            description: `Generated ${fallbackLocal.toUpperCase()} forecast with calibrated P10–P90 confidence bands.`,
          });
        }
      } else if (model === 'auto') {
        const best = pickBestLocalModel(series, dates);
        futureRows = buildLocalConformalRows(best.model);
        usedLabel = `Auto-Select → ${best.model.toUpperCase()} (${best.wmape.toFixed(1)}% WMAPE)`;
        summaryMarkdown = `Walk-forward holdout backtesting evaluated Seasonal Holt-Winters, DES, SES, and Croston SBA and automatically selected **${best.model.toUpperCase()}** (**${best.wmape.toFixed(1)}% WMAPE**) with **Split Conformal P10–P90 bands**.`;
      } else {
        futureRows = buildLocalConformalRows(model);
        usedLabel = `${model.toUpperCase()} (Conformal P10–P90)`;
        summaryMarkdown = `Computed **${model.toUpperCase()}** point forecast and empirical **Split Conformal P10–P90** intervals from holdout residuals.`;
      }

      setEngineUsedLabel(usedLabel);
      setRecommendationsText(summaryMarkdown);
      setAppliedHorizon(forecastHorizon);
      setAppliedAggregation(aggregationPeriod);
      setForecastStorage({
        forecastData: JSON.stringify(futureRows),
        scope:
          regionFilter === 'all' && categoryFilter === 'all' && skuFilter === 'all'
            ? 'all'
            : 'filtered',
        datasetKey: activeDatasetKey,
      });
      setOutputScopeKey(currentOutputKey);
      window.dispatchEvent(new Event('commercecast:data-updated'));

      const historicalPoints: ChartPoint[] = dataForApi.map((d) => ({
        date: d.date,
        sales: Number(d.sales ?? d.quantity ?? 0),
      }));

      const forecastPoints: ChartPoint[] = futureRows.map((d) => ({
        date: d.date,
        predicted_sales: d.predicted_sales,
        yhat_lower: d.yhat_lower,
        yhat_upper: d.yhat_upper,
        confidenceRange: [d.yhat_lower, d.yhat_upper],
      }));

      const combined = [...historicalPoints, ...forecastPoints].sort(
        (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
      );
      setChartData(combined);
    } catch {
      setError('Could not generate the forecast right now. Verify your dataset dates and try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleHorizonChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseInt(e.target.value, 10);
    if (isNaN(value)) {
      setForecastHorizon(1);
      setHorizonError(null);
      return;
    }
    setForecastHorizon(value);
    setHorizonError(value > 365 ? 'Horizon cannot exceed 365 days.' : null);
  };

  const handleAggregationChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseInt(e.target.value, 10);
    if (isNaN(value) || value < 1) {
      setAggregationPeriod(1);
      setAggregationError(null);
      return;
    }
    setAggregationPeriod(value);
    setAggregationError(value > 180 ? 'Aggregation period cannot exceed 180 days.' : null);
  };

  const handleCompareModels = async () => {
    if (selectedComparisonModels.length === 0) {
      setComparisonError('Select at least one model to compare.');
      return;
    }
    setIsComparing(true);
    setComparisonError(null);
    setComparisonResult(null);
    setComparisonSource(null);

    try {
      const dataForApi = aggregateData(filteredData, aggregationPeriod);
      if (dataForApi.length < 10) {
        const msg = 'Not enough periods for holdout comparison. Need at least 10 periods.';
        setComparisonError(msg);
        toast({
          variant: 'destructive',
          title: 'Insufficient History',
          description: msg,
        });
        setIsComparing(false);
        return;
      }

      try {
        const compareInput = aggregationPeriod > 1 ? aggregateData(filteredData, 1) : dataForApi;
        const pyResult = await compareModels(selectedComparisonModels, compareInput, forecastHorizon);
        setComparisonResult(pyResult);
        setComparisonSource('python');
        setOutputScopeKey(currentOutputKey);
      } catch {
        const series = dataForApi.map((d) => Number(d.sales ?? d.quantity ?? 0));
        const dates = dataForApi.map((d) => d.date);
        const holdoutPeriods = Math.min(
          forecastHorizon,
          Math.max(3, Math.floor(series.length * 0.2))
        );
        const localResult = backtestLocalModels(
          series,
          dates,
          selectedComparisonModels,
          holdoutPeriods
        );
        setComparisonResult(localResult);
        setComparisonSource('local');
        setOutputScopeKey(currentOutputKey);
        const trainLen = series.length - holdoutPeriods;
        toast({
          title: 'Holdout Backtest Complete',
          description:
            trainLen < 14
              ? `Evaluated ${holdoutPeriods} holdout periods in-browser (under 14 training periods, seasonal models fall back to trend smoothing).`
              : `Evaluated ${holdoutPeriods} holdout periods using in-browser backtesting.`,
        });
      }
    } finally {
      setIsComparing(false);
    }
  };

  const toggleComparisonModel = (m: string) => {
    setSelectedComparisonModels((prev) =>
      prev.includes(m) ? prev.filter((item) => item !== m) : [...prev, m]
    );
  };

  const bestComparisonModel = useMemo(() => {
    if (!comparisonResult || !isOutputCurrent) return null;
    let winner: string | null = null;
    let lowestWmape = Number.POSITIVE_INFINITY;
    Object.entries(comparisonResult.models).forEach(([name, data]) => {
      if (data.error || !Array.isArray(data.forecast) || data.forecast.length === 0) {
        return;
      }
      const pct = data.metrics.mape <= 1 ? data.metrics.mape * 100 : data.metrics.mape;
      if (pct < lowestWmape) {
        lowestWmape = pct;
        winner = name;
      }
    });
    return winner;
  }, [comparisonResult, isOutputCurrent]);

  const hasErrors = !!horizonError || !!aggregationError;

  const handleExportForecast = () => {
    if (!isOutputCurrent || !chartData || chartData.length === 0) return;

    const exportData = chartData.map((row) => ({
      Date: row.date,
      'Historical Sales': row.sales !== undefined ? row.sales : '',
      'Predicted Sales': row.predicted_sales !== undefined ? row.predicted_sales : '',
      'Lower Bound (P10)': row.yhat_lower !== undefined ? row.yhat_lower : '',
      'Upper Bound (P90)': row.yhat_upper !== undefined ? row.yhat_upper : '',
    }));

    import('@/utils/export-utils').then(({ exportToCSV }) => {
      exportToCSV(exportData, `forecast_export_${model}_${new Date().toISOString().split('T')[0]}`);
    });
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight">Demand Forecasting</h1>
          <p className="text-sm text-muted-foreground">
            Run statistical and ML time-series models with calibrated P10–P90 confidence intervals.
          </p>
        </div>
      </div>

      {!isSalesHydrated ? (
        <ForecastingSkeleton />
      ) : dataSourceStatus === 'empty' ? (
        <DatasetEmptyState
          title="No dataset for forecasting"
          description="Upload your historical sales CSV in Data Sources or load the 60-day demo store dataset to run statistical and ML forecasts."
          onLoadDemo={handleLoadDemoDataset}
        />
      ) : (
        <>
          <Card className="rounded-lg border-border/70">
            <CardHeader className="pb-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Configuration
              </p>
              <CardTitle className="text-base">Generate Demand Forecast</CardTitle>
              <CardDescription>
                Filter by region, category, or SKU, pick an aggregation window, and run a time-series model with calibrated P10–P90 intervals.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 items-start">
                  <div className="space-y-1.5">
                    <Label htmlFor="forecast-horizon">Forecast Horizon (Days)</Label>
                    <Input
                      id="forecast-horizon"
                      type="number"
                      value={forecastHorizon}
                      onChange={handleHorizonChange}
                      min="1"
                      max="365"
                      className={horizonError ? 'border-destructive' : ''}
                    />
                    {horizonError && <p className="text-xs text-destructive">{horizonError}</p>}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="aggregation-period">Aggregation Period (Days)</Label>
                    <Input
                      id="aggregation-period"
                      type="number"
                      value={aggregationPeriod}
                      onChange={handleAggregationChange}
                      min="1"
                      max="180"
                      className={aggregationError ? 'border-destructive' : ''}
                    />
                    {aggregationError && <p className="text-xs text-destructive">{aggregationError}</p>}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="model-select">Forecasting Engine</Label>
                    <Select value={model} onValueChange={(value) => setModel(value as EngineModelId)}>
                      <SelectTrigger id="model-select">
                        <SelectValue placeholder="Select an engine" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="auto">Auto-Select (Lowest WMAPE)</SelectItem>
                        <SelectItem value="prophet-python">Prophet (Seasonality ML)</SelectItem>
                        <SelectItem value="xgboost-python">XGBoost (Lag Features ML)</SelectItem>
                        <SelectItem value="arima-python">ARIMA (Statistical)</SelectItem>
                        <SelectItem value="ensemble">Weighted Ensemble (1 / WMAPE)</SelectItem>
                        <SelectItem value="holt-winters">Seasonal Holt-Winters</SelectItem>
                        <SelectItem value="croston-sba">Croston SBA (Intermittent SKU)</SelectItem>
                        <SelectItem value="des">Double Exponential Smoothing</SelectItem>
                        <SelectItem value="ses">Simple Exponential Smoothing</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="region-filter">Region</Label>
                    <Select value={regionFilter} onValueChange={setRegionFilter} disabled={regions.length <= 2}>
                      <SelectTrigger id="region-filter">
                        <SelectValue placeholder="All Regions" />
                      </SelectTrigger>
                      <SelectContent>
                        {regions.map((r) => (
                          <SelectItem key={r} value={r}>
                            {r === 'all' ? 'All Regions' : r}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="category-filter">Product Category</Label>
                    <Select value={categoryFilter} onValueChange={setCategoryFilter} disabled={categories.length <= 2}>
                      <SelectTrigger id="category-filter">
                        <SelectValue placeholder="All Categories" />
                      </SelectTrigger>
                      <SelectContent>
                        {categories.map((c) => (
                          <SelectItem key={c} value={c}>
                            {c === 'all' ? 'All Categories' : c}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="sku-filter">Product / SKU</Label>
                    <Select value={skuFilter} onValueChange={setSkuFilter} disabled={skus.length <= 2}>
                      <SelectTrigger id="sku-filter">
                        <SelectValue placeholder="All SKUs" />
                      </SelectTrigger>
                      <SelectContent>
                        {skus.map((s) => (
                          <SelectItem key={s} value={s}>
                            {s === 'all' ? 'All SKUs (Aggregate)' : s}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {recommendationReason && (
                  <Alert className="rounded-lg text-sm">
                    <Wand2 className="h-4 w-4" />
                    <AlertTitle>Model Recommendation</AlertTitle>
                    <AlertDescription>
                      {recommendedModel ? (
                        <>
                          Recommended engine: <span className="font-semibold uppercase">{recommendedModel}</span>.{' '}
                        </>
                      ) : null}
                      {recommendationReason}
                    </AlertDescription>
                  </Alert>
                )}

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Button type="submit" size="sm" disabled={isLoading || hasErrors} className="rounded-md">
                    {isLoading ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Generating Forecast...
                      </>
                    ) : (
                      <>
                        <AreaChart className="h-3.5 w-3.5" />
                        Generate Forecast
                      </>
                    )}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleRecommendModel}
                    disabled={isRecommending || isLoading || hasErrors}
                    className="rounded-md"
                  >
                    {isRecommending ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Analyzing...
                      </>
                    ) : (
                      <>
                        <Wand2 className="h-3.5 w-3.5" />
                        Recommend Best Model
                      </>
                    )}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          {error && (
            <Alert variant="destructive" className="rounded-lg">
              <AlertTitle>Forecast Error</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {forecastSummary && (
            <div className="space-y-5">
              {/* 4-Card Forecast Summary KPI Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <Card className="rounded-lg border-border/70">
                  <CardHeader className="flex flex-row items-center justify-between pb-1.5">
                    <CardTitle className="text-xs font-medium text-muted-foreground">
                      Projected Total Demand
                    </CardTitle>
                    <Activity className="h-4 w-4 text-primary" />
                  </CardHeader>
                  <CardContent>
                    <p className="text-2xl font-bold tabular-nums">
                      {forecastSummary.totalProjected.toLocaleString()} units
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Next {appliedHorizon} days
                    </p>
                  </CardContent>
                </Card>

                <Card className="rounded-lg border-border/70">
                  <CardHeader className="flex flex-row items-center justify-between pb-1.5">
                    <CardTitle className="text-xs font-medium text-muted-foreground">
                      Projected Daily Avg
                    </CardTitle>
                    <TrendingUp className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <p className="text-2xl font-bold tabular-nums">
                      {forecastSummary.avgDaily.toLocaleString()} / day
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Baseline run-rate
                    </p>
                  </CardContent>
                </Card>

                <Card className="rounded-lg border-border/70">
                  <CardHeader className="flex flex-row items-center justify-between pb-1.5">
                    <CardTitle className="text-xs font-medium text-muted-foreground">
                      Peak Demand Period
                    </CardTitle>
                    <Calendar className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <p className="text-2xl font-bold tabular-nums">
                      {forecastSummary.peakValue.toLocaleString()} units
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5 font-mono">
                      {forecastSummary.peakDate}
                    </p>
                  </CardContent>
                </Card>

                <Card className="rounded-lg border-border/70">
                  <CardHeader className="flex flex-row items-center justify-between pb-1.5">
                    <CardTitle className="text-xs font-medium text-muted-foreground">
                      Trend vs. Recent Period
                    </CardTitle>
                    <Award className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <p
                      className={cn(
                        'text-2xl font-bold tabular-nums',
                        forecastSummary.growthPct >= 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-amber-600 dark:text-amber-400'
                      )}
                    >
                      {forecastSummary.growthPct >= 0 ? '+' : ''}
                      {forecastSummary.growthPct.toFixed(1)}%
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Compared to trailing window
                    </p>
                  </CardContent>
                </Card>
              </div>

              {/* Chart with P10-P90 Confidence Band */}
              <Card className="rounded-lg border-border/70">
                <CardHeader className="flex flex-wrap flex-row items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <CardTitle className="text-base">Forecast Visualization (with P10–P90 Confidence Band)</CardTitle>
                      {engineUsedLabel && (
                        <Badge variant="secondary" className="rounded-md text-[11px]">
                          {engineUsedLabel}
                        </Badge>
                      )}
                    </div>
                    <CardDescription>
                      Solid line shows historical demand; dashed line and shaded band show projected demand and uncertainty bounds.
                    </CardDescription>
                  </div>
                  <Button variant="outline" size="sm" onClick={handleExportForecast} className="rounded-md">
                    <Download className="h-3.5 w-3.5" />
                    Export CSV
                  </Button>
                </CardHeader>
                <CardContent>
                  <div className="w-full overflow-x-auto">
                    <div className="h-[380px] min-w-[700px]">
                      <ChartContainer
                        config={{
                          sales: { label: 'Historical Sales', color: 'hsl(var(--chart-1))' },
                          predicted_sales: { label: 'Forecasted Sales', color: 'hsl(var(--chart-2))' },
                          confidenceRange: { label: 'P10–P90 Band', color: 'hsl(var(--chart-2))' },
                        }}
                        className="h-full w-full"
                      >
                        <ResponsiveContainer>
                          <ComposedChart data={chartData} margin={{ top: 16, right: 24, left: 12, bottom: 20 }}>
                            <XAxis
                              dataKey="date"
                              tickLine={false}
                              axisLine={false}
                              tickMargin={8}
                              angle={-40}
                              textAnchor="end"
                              height={56}
                            />
                            <YAxis tickLine={false} axisLine={false} tickMargin={8} />
                            <Tooltip content={<ChartTooltipContent indicator="dot" />} />
                            <Legend verticalAlign="top" height={36} />
                            <Area
                              type="monotone"
                              dataKey="confidenceRange"
                              stroke="none"
                              fill="var(--color-predicted_sales)"
                              fillOpacity={0.14}
                              name="P10–P90 Band"
                            />
                            <Line
                              type="monotone"
                              dataKey="sales"
                              stroke="var(--color-sales)"
                              strokeWidth={2}
                              dot={{ r: 2 }}
                              name="Historical Sales"
                            />
                            <Line
                              type="monotone"
                              dataKey="predicted_sales"
                              stroke="var(--color-predicted_sales)"
                              strokeDasharray="5 5"
                              strokeWidth={2}
                              dot={{ r: 2 }}
                              name="Forecasted Sales"
                            />
                          </ComposedChart>
                        </ResponsiveContainer>
                      </ChartContainer>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {recommendationsText && (
                <Card className="rounded-lg border-border/70">
                  <CardHeader className="flex flex-row items-center gap-2 pb-3">
                    <Bot className="h-5 w-5 text-primary" />
                    <CardTitle className="text-base">Forecast Methodology &amp; Notes</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <Markdown content={recommendationsText} />
                  </CardContent>
                </Card>
              )}
            </div>
          )}

          {/* Model Comparison & Walk-Forward Backtest */}
          <Card className="rounded-lg border-border/70">
            <CardHeader className="pb-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Backtesting
              </p>
              <CardTitle className="text-base">Model Comparison &amp; Accuracy</CardTitle>
              <CardDescription>
                Evaluate competing models on a held-out validation window to measure MAE, RMSE, and WMAPE before committing.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="space-y-3">
                <Label>Select Models to Compare</Label>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {COMPARISON_OPTIONS.map((opt) => {
                    const selected = selectedComparisonModels.includes(opt.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => toggleComparisonModel(opt.id)}
                        className={cn(
                          'flex items-start justify-between gap-2 rounded-md border p-3 text-left transition-colors',
                          selected
                            ? 'border-primary bg-primary/5'
                            : 'border-border/70 bg-muted/20 hover:bg-muted/40'
                        )}
                      >
                        <div className="space-y-0.5">
                          <p className="text-sm font-medium text-foreground">{opt.label}</p>
                          <p className="text-[11px] text-muted-foreground">{opt.hint}</p>
                        </div>
                        <span
                          className={cn(
                            'mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-sm border',
                            selected
                              ? 'border-primary bg-primary text-primary-foreground'
                              : 'border-border bg-background'
                          )}
                        >
                          {selected && <Check className="h-3 w-3" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <Button size="sm" onClick={handleCompareModels} disabled={isComparing || isLoading} className="rounded-md">
                  {isComparing ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Running Backtest...
                    </>
                  ) : (
                    'Compare Models'
                  )}
                </Button>
              </div>

              {comparisonError && (
                <Alert variant="destructive" className="rounded-lg">
                  <AlertTitle>Comparison Error</AlertTitle>
                  <AlertDescription>{comparisonError}</AlertDescription>
                </Alert>
              )}

              {isOutputCurrent && comparisonResult && (
                <div className="space-y-5">
                  <div className="rounded-md border border-border/70 overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Model</TableHead>
                          <TableHead>MAE</TableHead>
                          <TableHead>RMSE</TableHead>
                          <TableHead>WMAPE</TableHead>
                          <TableHead className="text-right">Action</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {Object.entries(comparisonResult.models).map(([name, data]) => {
                          const hasModelError = Boolean(data.error) || !Array.isArray(data.forecast) || data.forecast.length === 0;
                          const wmapePct = data.metrics.mape <= 1 ? data.metrics.mape * 100 : data.metrics.mape;
                          const isWinner = !hasModelError && name === bestComparisonModel;
                          return (
                            <TableRow key={name}>
                              <TableCell className="font-medium capitalize">
                                <div className="flex items-center gap-2">
                                  <span>{name}</span>
                                  {hasModelError && (
                                    <Badge variant="destructive" className="rounded-full text-[10px] px-1.5 py-0">
                                      Failed
                                    </Badge>
                                  )}
                                  {isWinner && (
                                    <Badge variant="outline" className="rounded-full border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[10px] px-1.5 py-0">
                                      Lowest Error
                                    </Badge>
                                  )}
                                  {comparisonSource === 'local' && !hasModelError && (
                                    <span className="text-[10px] text-muted-foreground">(local)</span>
                                  )}
                                </div>
                              </TableCell>
                              <TableCell className="tabular-nums">{hasModelError ? '—' : data.metrics.mae.toFixed(2)}</TableCell>
                              <TableCell className="tabular-nums">{hasModelError ? '—' : data.metrics.rmse.toFixed(2)}</TableCell>
                              <TableCell className="tabular-nums">{hasModelError ? '—' : `${wmapePct.toFixed(2)}%`}</TableCell>
                              <TableCell className="text-right">
                                <Button
                                  type="button"
                                  size="sm"
                                  disabled={hasModelError}
                                  variant={isWinner ? 'default' : 'outline'}
                                  className="h-7 rounded-md text-xs"
                                  onClick={() => {
                                    const target = SETTINGS_TO_ENGINE_MAP[name];
                                    if (target) setModel(target);
                                    toast({
                                      title: 'Engine Selected',
                                      description: `Switched Forecasting Engine to ${name.toUpperCase()}.`,
                                    });
                                  }}
                                >
                                  Use Model
                                </Button>
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>

                  <div className="h-[380px] w-full border rounded-md p-4">
                    <h3 className="text-sm font-medium mb-3">Holdout Backtest (Actual vs Predicted)</h3>
                    <ChartContainer
                      config={{
                        actual: { label: 'Actual', color: 'hsl(var(--foreground))' },
                        prophet: { label: 'Prophet', color: 'hsl(var(--chart-1))' },
                        arima: { label: 'ARIMA', color: 'hsl(var(--chart-2))' },
                        xgboost: { label: 'XGBoost', color: 'hsl(var(--chart-3))' },
                        ensemble: { label: 'Ensemble', color: 'hsl(var(--chart-4))' },
                      }}
                      className="h-full w-full"
                    >
                      <ResponsiveContainer>
                        <LineChart
                          data={comparisonResult.dates.map((date, i) => {
                            const point: Record<string, string | number> = {
                              date,
                              actual: comparisonResult.actuals[i],
                            };
                            Object.entries(comparisonResult.models).forEach(([name, data]) => {
                              if (data.forecast[i] !== undefined) {
                                point[name] = data.forecast[i];
                              }
                            });
                            return point;
                          })}
                          margin={{ top: 16, right: 24, left: 12, bottom: 20 }}
                        >
                          <XAxis
                            dataKey="date"
                            tickLine={false}
                            axisLine={false}
                            tickMargin={8}
                            angle={-40}
                            textAnchor="end"
                            height={56}
                          />
                          <YAxis tickLine={false} axisLine={false} tickMargin={8} />
                          <Tooltip content={<ChartTooltipContent />} />
                          <Legend verticalAlign="top" height={36} />
                          <Line type="monotone" dataKey="actual" stroke="var(--color-actual)" strokeWidth={2} dot={{ r: 3 }} />
                          {selectedComparisonModels.map((m) => (
                            <Line
                              key={m}
                              type="monotone"
                              dataKey={m}
                              stroke={`var(--color-${m})`}
                              strokeDasharray="5 5"
                              strokeWidth={2}
                              dot={false}
                            />
                          ))}
                        </LineChart>
                      </ResponsiveContainer>
                    </ChartContainer>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="rounded-lg border-border/70">
            <CardHeader>
              <CardTitle className="text-base">Model Information &amp; Methodology</CardTitle>
              <CardDescription>
                Understanding the forecasting engines, conformal prediction intervals, and backtest metrics.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Accordion type="single" collapsible className="w-full">
                <AccordionItem value="models">
                  <AccordionTrigger>Forecasting Engines Explained</AccordionTrigger>
                  <AccordionContent>
                    <div className="space-y-4 text-sm text-muted-foreground">
                      <div>
                        <h4 className="font-semibold text-foreground mb-1">ML &amp; Statistical Backend</h4>
                        <ul className="list-disc pl-4 space-y-1">
                          <li><strong>Prophet (Seasonality ML):</strong> Additive decomposition for trend, weekly/yearly seasonality, and holiday effects.</li>
                          <li><strong>XGBoost (Lag Features ML):</strong> Gradient-boosted trees trained on lag and calendar features for non-linear demand patterns.</li>
                          <li><strong>ARIMA (Statistical):</strong> Auto-regressive integrated moving average tuned for trended series.</li>
                          <li><strong>Weighted Ensemble (1 / WMAPE):</strong> Blends model outputs inversely weighted by holdout validation error.</li>
                        </ul>
                      </div>
                      <div>
                        <h4 className="font-semibold text-foreground mb-1">In-Browser Statistical &amp; Intermittent Engines</h4>
                        <ul className="list-disc pl-4 space-y-1">
                          <li><strong>Seasonal Holt-Winters:</strong> Level + trend + 7-day seasonal component with Split Conformal P10–P90 bands.</li>
                          <li><strong>Croston SBA (Intermittent SKU):</strong> Syntetos-Boylan Approximation designed for sparse SKU demand with frequent zero-sale days.</li>
                          <li><strong>Double / Simple Exponential Smoothing:</strong> Fast linear-trend and level baselines.</li>
                        </ul>
                      </div>
                    </div>
                  </AccordionContent>
                </AccordionItem>
                <AccordionItem value="metrics">
                  <AccordionTrigger>Accuracy Metrics &amp; Conformal Intervals</AccordionTrigger>
                  <AccordionContent>
                    <div className="space-y-3 text-sm text-muted-foreground">
                      <p>
                        Models are evaluated on a held-out validation window using walk-forward backtesting, and prediction intervals (P10–P90) are calibrated from holdout absolute residuals via Split Conformal Prediction.
                      </p>
                      <ul className="list-disc pl-4 space-y-1.5">
                        <li><strong>MAE:</strong> Average unit error across holdout periods (lower is better).</li>
                        <li><strong>RMSE:</strong> Penalizes large forecast misses more heavily (lower is better).</li>
                        <li><strong>WMAPE:</strong> Volume-weighted percentage error that stays stable even on zero-sale days (lower is better).</li>
                      </ul>
                    </div>
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
