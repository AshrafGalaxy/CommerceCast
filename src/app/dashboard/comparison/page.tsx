'use client';

import { useState, useMemo } from 'react';
import { TrendingUp, TrendingDown, ArrowLeftRight, Upload, X, Download, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useCurrency, currencyMap } from '@/contexts/currency-context';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import useLocalStorage from '@/hooks/use-local-storage';
import { format, subDays } from 'date-fns';
import { DateRangePicker, type DateRangePreset } from '@/components/ui/date-range-picker';
import { DateRange } from 'react-day-picker';
import { DatasetEmptyState, buildDemoSalesStorage } from '@/components/dataset-empty-state';
import { ComparisonSkeleton } from '@/components/page-skeletons';
import { cn } from '@/lib/utils';
import {
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    Legend,
    ResponsiveContainer,
    LineChart,
    Line,
} from 'recharts';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';

// --- Types ---
type SalesDataRow = {
    date: string;
    sales: number;
    revenue: number;
    product_id: string;
    product_category: string;
    region: string;
    [key: string]: unknown;
};

type SalesDataStorage = {
    currentData: string;
    history: unknown[];
};

type ComparisonMetric = {
    label: string;
    valueA: number;
    valueB: number;
    change: number; // Absolute change
    percentChange: number;
    format: 'currency' | 'number' | 'percent';
};

import { parseCommerceCsv } from '@/lib/csv-parser';

// --- Helper Functions ---
const parseCsv = (csv: string): SalesDataRow[] => {
    const { rows } = parseCommerceCsv(csv);
    return rows.map((row) => ({
        date: row.date,
        sales: row.sales,
        revenue: row.revenue ?? 0,
        product_id: row.product_id || 'unknown',
        product_category: row.product_category || 'Uncategorized',
        region: row.region || 'Unknown',
        unit_cost: row.unit_cost ?? 0,
    }));
};

const toYmd = (date: Date): string => format(date, 'yyyy-MM-dd');

const parseYmdLocal = (ymd: string): Date => {
    const [y, m, d] = ymd.split('-').map(Number);
    if (!y || !m || !d) return new Date(ymd);
    return new Date(y, m - 1, d);
};

const utcCalendarDiffDays = (from: Date, to: Date): number => {
    const a = Date.UTC(from.getFullYear(), from.getMonth(), from.getDate());
    const b = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate());
    return Math.round(Math.abs(b - a) / 86400000);
};

const filterRowsByRange = (rows: SalesDataRow[], range?: DateRange): SalesDataRow[] => {
    if (!range?.from || !range?.to) return [];
    const fromStr = toYmd(range.from);
    const toStr = toYmd(range.to);
    const [start, end] = fromStr <= toStr ? [fromStr, toStr] : [toStr, fromStr];
    return rows.filter((r) => r.date >= start && r.date <= end);
};

export default function ComparisonPage() {
    const { toast } = useToast();
    const { currency, symbol, formatCurrency } = useCurrency();
    const locale = currencyMap[currency]?.locale ?? 'en-IN';
    const [salesStorage, setSalesStorage, isSalesHydrated] = useLocalStorage<SalesDataStorage>('sales-data', { currentData: '', history: [] });

    // --- State ---
    const [comparisonMode, setComparisonMode] = useState<'internal' | 'external'>('internal');

    const [hoveredBarPos, setHoveredBarPos] = useState<{
        chart: 'revenue' | 'volume';
        x: number;
        y: number;
    } | null>(null);

    const handleBarChartMouseMove = (
        chart: 'revenue' | 'volume',
        e: React.MouseEvent<HTMLDivElement>
    ) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const relX = e.clientX - rect.left;
        const relY = e.clientY - rect.top;
        const x = relX + 230 > rect.width ? Math.max(8, relX - 224) : relX + 14;
        const y = Math.max(8, Math.min(rect.height - 96, relY - 36));
        setHoveredBarPos({ chart, x, y });
    };
    // User-selected date ranges keyed to current dataset so new uploads auto-reset overrides
    const [selectionOverride, setSelectionOverride] = useState<{
        datasetKey: string;
        periodA?: DateRange;
        periodB?: DateRange;
        preset?: '7d' | '14d' | '30d' | 'half' | 'custom';
    }>({ datasetKey: '' });

    // External Mode: Second Dataset
    const [externalData, setExternalData] = useState<SalesDataRow[]>([]);
    const [externalName, setExternalName] = useState<string>('Competitor');

    // Main Data
    const mainData = useMemo(
        () => (salesStorage.currentData ? parseCsv(salesStorage.currentData) : []),
        [salesStorage.currentData]
    );

    const handleLoadDemoDataset = () => {
        const { currentData, history, recordCount } = buildDemoSalesStorage(
            (salesStorage?.history || []) as Array<{ fileName: string; uploadDate: string; size: number; recordCount: number; data: string }>
        );
        setSalesStorage({ currentData, history });
        window.dispatchEvent(new Event('commercecast:data-updated'));
        toast({
            title: 'Demo Dataset Loaded',
            description: `Loaded ${recordCount} records for period comparison.`,
        });
    };

    const datasetBounds = useMemo(() => {
        if (mainData.length === 0) {
            return {
                datasetKey: '',
                minDate: undefined as Date | undefined,
                maxDate: undefined as Date | undefined,
                totalSpanDays: 0,
                presets: [] as DateRangePreset[],
                defaultPreset: 'half' as '7d' | '14d' | '30d' | 'half',
                defaultPeriodA: undefined as DateRange | undefined,
                defaultPeriodB: undefined as DateRange | undefined,
            };
        }
        let minStr = mainData[0].date;
        let maxStr = mainData[0].date;
        for (const r of mainData) {
            if (r.date < minStr) minStr = r.date;
            if (r.date > maxStr) maxStr = r.date;
        }
        const datasetKey = `${mainData.length}:${minStr}:${maxStr}`;
        const minDate = parseYmdLocal(minStr);
        const maxDate = parseYmdLocal(maxStr);
        const totalSpanDays = utcCalendarDiffDays(minDate, maxDate) + 1;

        const buildPair = (days: number): { a: DateRange; b: DateRange } => {
            const win = Math.min(days, Math.max(1, Math.floor(totalSpanDays / 2)));
            const aEnd = maxDate;
            const aStart = totalSpanDays > 1 ? subDays(aEnd, win - 1) : minDate;
            const bEnd = totalSpanDays > 1 ? subDays(aStart, 1) : minDate;
            const rawBStart = subDays(bEnd, win - 1);
            const bStart = rawBStart < minDate ? minDate : rawBStart;
            return {
                a: { from: aStart, to: aEnd },
                b: { from: bStart < bEnd ? bStart : minDate, to: bEnd >= minDate ? bEnd : minDate },
            };
        };

        const defaultPreset: '7d' | '14d' | '30d' | 'half' =
            totalSpanDays >= 60 ? '30d' : totalSpanDays >= 28 ? '14d' : totalSpanDays >= 14 ? '7d' : 'half';
        const defaultTargetDays =
            defaultPreset === '30d' ? 30 : defaultPreset === '14d' ? 14 : defaultPreset === '7d' ? 7 : Math.max(1, Math.floor(totalSpanDays / 2));
        const defaultPair = buildPair(defaultTargetDays);

        const presets: DateRangePreset[] = [];
        if (totalSpanDays >= 7) {
            presets.push({ label: 'Last 7 days', range: { from: subDays(maxDate, 6), to: maxDate } });
        }
        if (totalSpanDays >= 14) {
            presets.push({ label: 'Last 14 days', range: { from: subDays(maxDate, 13), to: maxDate } });
        }
        if (totalSpanDays >= 30) {
            presets.push({ label: 'Last 30 days', range: { from: subDays(maxDate, 29), to: maxDate } });
        }
        presets.push({ label: 'Full Dataset', range: { from: minDate, to: maxDate } });

        return {
            datasetKey,
            minDate,
            maxDate,
            totalSpanDays,
            presets,
            defaultPreset,
            defaultPeriodA: defaultPair.a,
            defaultPeriodB: defaultPair.b,
        };
    }, [mainData]);

    const isSameDataset = selectionOverride.datasetKey === datasetBounds.datasetKey;
    const periodA = (isSameDataset ? selectionOverride.periodA : undefined) ?? datasetBounds.defaultPeriodA;
    const periodB = (isSameDataset ? selectionOverride.periodB : undefined) ?? datasetBounds.defaultPeriodB;
    const activePreset = (isSameDataset ? selectionOverride.preset : undefined) ?? datasetBounds.defaultPreset;

    const setPeriodAOverride = (range: DateRange | undefined, preset?: '7d' | '14d' | '30d' | 'half' | 'custom') => {
        setSelectionOverride((prev) => ({
            datasetKey: datasetBounds.datasetKey,
            periodA: range,
            periodB: prev.datasetKey === datasetBounds.datasetKey ? prev.periodB : undefined,
            preset: preset ?? 'custom',
        }));
    };

    const setPeriodBOverride = (range: DateRange | undefined, preset?: '7d' | '14d' | '30d' | 'half' | 'custom') => {
        setSelectionOverride((prev) => ({
            datasetKey: datasetBounds.datasetKey,
            periodA: prev.datasetKey === datasetBounds.datasetKey ? prev.periodA : undefined,
            periodB: range,
            preset: preset ?? 'custom',
        }));
    };

    const applyQuickPair = (preset: '7d' | '14d' | '30d' | 'half') => {
        if (!datasetBounds.minDate || !datasetBounds.maxDate) return;
        const { minDate, maxDate, totalSpanDays } = datasetBounds;
        const requiredSpan = preset === '7d' ? 14 : preset === '14d' ? 28 : preset === '30d' ? 60 : 2;
        if (totalSpanDays < requiredSpan) return;

        const targetDays =
            preset === '7d'
                ? 7
                : preset === '14d'
                  ? 14
                  : preset === '30d'
                    ? 30
                    : Math.max(1, Math.floor(totalSpanDays / 2));
        const aEnd = maxDate;
        const aStart = totalSpanDays > 1 ? subDays(aEnd, targetDays - 1) : minDate;
        const bEnd = totalSpanDays > 1 ? subDays(aStart, 1) : minDate;
        const rawBStart = subDays(bEnd, targetDays - 1);
        const bStart = rawBStart < minDate ? minDate : rawBStart;

        setSelectionOverride({
            datasetKey: datasetBounds.datasetKey,
            periodA: { from: aStart, to: aEnd },
            periodB: { from: bStart < bEnd ? bStart : minDate, to: bEnd >= minDate ? bEnd : minDate },
            preset,
        });
    };

    const handleSwapPeriods = () => {
        if (!periodA || !periodB) return;
        setSelectionOverride({
            datasetKey: datasetBounds.datasetKey,
            periodA: periodB,
            periodB: periodA,
            preset: 'custom',
        });
    };

    const countRangeDays = (range?: DateRange): number => {
        if (!range?.from || !range?.to) return 0;
        return utcCalendarDiffDays(range.from, range.to) + 1;
    };

    // Handle External File Upload
    const handleExternalUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
            const text = event.target?.result as string;
            const parsed = parseCsv(text);
            if (parsed.length > 0) {
                setExternalData(parsed);
                setExternalName(file.name.replace('.csv', ''));
                toast({ title: 'Competitor Data Loaded', description: `Loaded ${parsed.length} records.` });
            } else {
                toast({
                    variant: 'destructive',
                    title: 'Could Not Read File',
                    description: 'Please upload a valid CSV containing date and sales columns.',
                });
            }
        };
        reader.readAsText(file);
    };

    const { dataA, dataB, externalAlignedStart } = useMemo(() => {
        const filteredA = filterRowsByRange(mainData, periodA);
        if (comparisonMode === 'internal') {
            return {
                dataA: filteredA,
                dataB: filterRowsByRange(mainData, periodB),
                externalAlignedStart: undefined as Date | undefined,
            };
        }

        const matchedExternal = filterRowsByRange(externalData, periodA);
        if (matchedExternal.length > 0 && periodA?.from) {
            return {
                dataA: filteredA,
                dataB: matchedExternal,
                externalAlignedStart: periodA.from,
            };
        }

        let minExtDate: Date | undefined;
        if (externalData.length > 0) {
            let minStr = externalData[0].date;
            for (const r of externalData) {
                if (r.date < minStr) minStr = r.date;
            }
            minExtDate = parseYmdLocal(minStr);
        }

        return {
            dataA: filteredA,
            dataB: externalData,
            externalAlignedStart: minExtDate,
        };
    }, [mainData, externalData, comparisonMode, periodA, periodB]);

    // --- Metrics Calculation ---
    const metrics = useMemo(() => {
        if (comparisonMode === 'internal') {
            if (!periodA?.from || !periodA?.to || !periodB?.from || !periodB?.to) return null;
        } else {
            if (!periodA?.from || !periodA?.to) return null;
        }

        const calc = (data: SalesDataRow[]) => {
            const revenue = data.reduce((sum, r) => sum + r.revenue, 0);
            const sales = data.reduce((sum, r) => sum + r.sales, 0);
            const txns = data.length;
            const aov = txns > 0 ? revenue / txns : 0;
            return { revenue, sales, txns, aov };
        };

        const resA = calc(dataA);
        const resB = calc(dataB);

        const createMetric = (label: string, valA: number, valB: number, fmt: 'currency' | 'number'): ComparisonMetric => {
            const change = valA - valB;
            const percentChange = valB !== 0 ? (change / valB) * 100 : (valA > 0 ? 100 : 0);
            return { label, valueA: valA, valueB: valB, change, percentChange, format: fmt };
        };

        return [
            createMetric('Total Revenue', resA.revenue, resB.revenue, 'currency'),
            createMetric('Units Sold', resA.sales, resB.sales, 'number'),
            createMetric('Transactions', resA.txns, resB.txns, 'number'),
            createMetric('Avg Order Value', resA.aov, resB.aov, 'currency'),
        ];
    }, [dataA, dataB, comparisonMode, periodA, periodB]);

    // --- Chart Data Preparation ---
    const chartData = useMemo(() => {
        if (!periodA?.from || !periodA?.to) return { barData: [], lineData: [] };

        // 1. Bar Chart Data (Totals)
        const barData = metrics ? [
            { name: 'Revenue', A: metrics[0].valueA, B: metrics[0].valueB },
            { name: 'Units', A: metrics[1].valueA, B: metrics[1].valueB },
        ] : [];

        // 2. Line Chart Data (Daily Trend Overlay)
        const getDayIndex = (date: Date, start: Date) => {
            const normDate = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
            const normStart = Date.UTC(start.getFullYear(), start.getMonth(), start.getDate());
            return Math.max(1, Math.floor((normDate - normStart) / 86400000) + 1);
        };

        const dailyMap = new Map<number, { day: number; A: number; B: number; dateA?: string; dateB?: string }>();

        const processDaily = (data: SalesDataRow[], periodStart: Date, key: 'A' | 'B') => {
            data.forEach(d => {
                const date = parseYmdLocal(d.date);
                const dayIdx = getDayIndex(date, periodStart);
                if (!dailyMap.has(dayIdx)) dailyMap.set(dayIdx, { day: dayIdx, A: 0, B: 0 });
                const entry = dailyMap.get(dayIdx)!;
                entry[key] += d.revenue;
                const formattedDate = format(date, 'MMM d, yyyy');
                if (key === 'A') entry.dateA = formattedDate;
                else entry.dateB = formattedDate;
            });
        };

        if (periodA.from) processDaily(dataA, periodA.from, 'A');
        if (comparisonMode === 'internal' && periodB?.from) processDaily(dataB, periodB.from, 'B');
        if (comparisonMode === 'external' && externalAlignedStart) processDaily(dataB, externalAlignedStart, 'B');

        const lineData = Array.from(dailyMap.values()).sort((a, b) => a.day - b.day);

        return { barData, lineData };
    }, [metrics, dataA, dataB, comparisonMode, periodA, periodB, externalAlignedStart]);

    const formatValue = (val: number, fmt: 'currency' | 'number' | 'percent') => {
        if (fmt === 'currency') return formatCurrency(val, { maximumFractionDigits: 0 });
        if (fmt === 'percent') return `${val.toFixed(1)}%`;
        return val.toLocaleString();
    };

        const aDays = countRangeDays(periodA);
        const bDays = (() => {
            if (comparisonMode === 'internal') return countRangeDays(periodB);
            if (dataB.length === 0) return countRangeDays(periodA);
            let minB = dataB[0].date;
            let maxB = dataB[0].date;
            for (const r of dataB) {
                if (r.date < minB) minB = r.date;
                if (r.date > maxB) maxB = r.date;
            }
            return utcCalendarDiffDays(parseYmdLocal(minB), parseYmdLocal(maxB)) + 1;
        })();

        const hasPeriodOverlap = (() => {
            if (comparisonMode !== 'internal' || !periodA?.from || !periodA?.to || !periodB?.from || !periodB?.to) {
                return false;
            }
            const aFrom = toYmd(periodA.from);
            const aTo = toYmd(periodA.to);
            const bFrom = toYmd(periodB.from);
            const bTo = toYmd(periodB.to);
            const [aStart, aEnd] = aFrom <= aTo ? [aFrom, aTo] : [aTo, aFrom];
            const [bStart, bEnd] = bFrom <= bTo ? [bFrom, bTo] : [bTo, bFrom];
            return aStart <= bEnd && bStart <= aEnd;
        })();

        const hasDurationMismatch = comparisonMode === 'internal' && aDays > 0 && bDays > 0 && aDays !== bDays;

        const formatRangeCompact = (range?: DateRange) =>
            range?.from && range?.to
                ? `${format(range.from, 'MMM d')} – ${format(range.to, 'MMM d, yyyy')}`
                : 'No range';
        const periodARangeLabel = formatRangeCompact(periodA);
        const periodBRangeLabel = (() => {
            if (comparisonMode === 'internal') return formatRangeCompact(periodB);
            if (dataB.length === 0) return externalName;
            let minB = dataB[0].date;
            let maxB = dataB[0].date;
            for (const r of dataB) {
                if (r.date < minB) minB = r.date;
                if (r.date > maxB) maxB = r.date;
            }
            return `${format(parseYmdLocal(minB), 'MMM d')} – ${format(parseYmdLocal(maxB), 'MMM d, yyyy')}`;
        })();

        const renderBarTooltip = (
            chartTitle: string,
            fmt: 'currency' | 'number',
            colorA: string
        ) => {
            return function BarTooltip({
                active,
                payload,
            }: {
                active?: boolean;
                payload?: ReadonlyArray<{
                    dataKey?: unknown;
                    value?: unknown;
                    payload?: { A: number; B: number };
                }>;
            }) {
                if (!active || !payload || payload.length === 0) return null;
                const item = payload[0];
                const row = item?.payload;
                if (!row) return null;
                const isPeriodA = item.dataKey === 'A';
                const labelB = comparisonMode === 'internal' ? 'Period B' : externalName;
                const activeLabel = isPeriodA ? 'Period A' : labelB;
                const activeDays = isPeriodA ? aDays : bDays;
                const activeRange = isPeriodA ? periodARangeLabel : periodBRangeLabel;
                const activeVal = isPeriodA ? row.A : row.B;
                const activeColor = isPeriodA ? colorA : '#94a3b8';
                const pctVsB = row.B !== 0 ? ((row.A - row.B) / row.B) * 100 : row.A > 0 ? 100 : 0;

                return (
                    <div className="rounded-lg border border-border/70 bg-popover px-3 py-2.5 text-xs shadow-md space-y-1.5 min-w-[210px]">
                        <div className="flex items-center justify-between gap-3">
                            <span className="flex items-center gap-1.5 font-semibold text-foreground">
                                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: activeColor }} />
                                {activeLabel} ({activeDays}d)
                            </span>
                            {isPeriodA && (
                                <span
                                    className={cn(
                                        'font-semibold tabular-nums',
                                        pctVsB >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-destructive'
                                    )}
                                >
                                    {pctVsB > 0 ? '+' : ''}
                                    {pctVsB.toFixed(1)}%
                                </span>
                            )}
                        </div>
                        <p className="text-[11px] text-muted-foreground">{activeRange}</p>
                        <div className="flex items-baseline justify-between gap-4 pt-1 border-t border-border/50 tabular-nums">
                            <span className="text-muted-foreground">{chartTitle}</span>
                            <div className="text-right">
                                <span className="font-semibold text-foreground">{formatValue(activeVal, fmt)}</span>
                                <span className="text-[11px] text-muted-foreground ml-1.5">
                                    ({formatValue(activeVal / Math.max(1, activeDays), fmt)}/d)
                                </span>
                            </div>
                        </div>
                    </div>
                );
            };
        };

        const handleExportComparison = () => {
            if (!metrics || dataA.length === 0) return;
            const rows = metrics.map((m) => `${m.label},${m.valueA.toFixed(2)},${m.valueB.toFixed(2)},${m.change.toFixed(2)},${m.percentChange.toFixed(1)}%`);
            const csv = ['Metric,Period A,Period B,Change,% Change', ...rows].join('\n');
            const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `comparison_summary_${toYmd(new Date())}.csv`;
            a.click();
            URL.revokeObjectURL(url);
            toast({ title: 'Comparison Exported', description: 'Downloaded comparison KPI summary CSV.' });
        };

        return (
        <div className="mx-auto max-w-6xl space-y-6">
            {/* Header */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div className="flex flex-col gap-1">
                    <h1 className="text-2xl font-semibold tracking-tight">Sales Comparison</h1>
                    <p className="text-sm text-muted-foreground">Analyze performance across periods or external benchmarks.</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    {mainData.length > 0 && metrics && (
                        <Button variant="outline" size="sm" onClick={handleExportComparison} className="h-8 rounded-md text-xs">
                            <Download className="mr-1.5 h-3.5 w-3.5" />
                            Export Summary
                        </Button>
                    )}
                    <div className="flex items-center gap-1 bg-muted p-1 rounded-md">
                        <Button
                            variant={comparisonMode === 'internal' ? 'default' : 'ghost'}
                            size="sm"
                            className="h-7 rounded-md text-xs"
                            onClick={() => setComparisonMode('internal')}
                        >
                            Internal (Time)
                        </Button>
                        <Button
                            variant={comparisonMode === 'external' ? 'default' : 'ghost'}
                            size="sm"
                            className="h-7 rounded-md text-xs"
                            onClick={() => setComparisonMode('external')}
                        >
                            External (Benchmark)
                        </Button>
                    </div>
                </div>
            </div>

            {!isSalesHydrated ? (
                <ComparisonSkeleton />
            ) : mainData.length === 0 ? (
                <DatasetEmptyState
                    title="No comparison data yet"
                    description="Upload your sales dataset in Data Sources or load the demo dataset to compare periods and benchmarks."
                    onLoadDemo={handleLoadDemoDataset}
                />
            ) : (
                <>
            {/* Setup Card */}
            <Card className="rounded-lg border-border/70">
                <CardHeader className="pb-4">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <div>
                            <CardTitle className="text-base">Comparison Setup</CardTitle>
                            <CardDescription>
                                {comparisonMode === 'internal'
                                    ? 'Select two date windows or use a quick dataset preset.'
                                    : 'Compare Period A against an uploaded competitor or benchmark CSV.'}
                            </CardDescription>
                        </div>
                        {comparisonMode === 'internal' && (
                            <div className="flex flex-wrap items-center gap-1.5">
                                {([
                                    { id: '7d', label: '7d vs Prior', minSpan: 14 },
                                    { id: '14d', label: '14d vs Prior', minSpan: 28 },
                                    { id: '30d', label: '30d vs Prior', minSpan: 60 },
                                    { id: 'half', label: 'Split Half', minSpan: 2 },
                                ] as const).map((p) => {
                                    const isEligible = datasetBounds.totalSpanDays >= p.minSpan;
                                    return (
                                        <Button
                                            key={p.id}
                                            type="button"
                                            size="sm"
                                            disabled={!isEligible}
                                            title={
                                                isEligible
                                                    ? `Compare ${p.label}`
                                                    : `Requires at least ${p.minSpan} days of history (dataset spans ${datasetBounds.totalSpanDays}d)`
                                            }
                                            variant={activePreset === p.id ? 'default' : 'outline'}
                                            className="h-7 px-2.5 text-xs rounded-md"
                                            onClick={() => applyQuickPair(p.id)}
                                        >
                                            {p.label}
                                        </Button>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </CardHeader>
                <CardContent>
                    <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto_1fr] gap-4 items-stretch">
                        {/* Period A Pod */}
                        <div className="rounded-md border border-border/70 bg-muted/20 p-4 space-y-2.5">
                            <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                    <span className="h-2.5 w-2.5 rounded-full bg-primary" />
                                    <Label className="text-xs font-semibold">Period A (Primary)</Label>
                                </div>
                                <span className="text-[11px] text-muted-foreground tabular-nums">
                                    {aDays}d · {dataA.length} rows
                                </span>
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <DateRangePicker
                                    date={periodA}
                                    setDate={(r) => setPeriodAOverride(r, 'custom')}
                                    presets={datasetBounds.presets}
                                    minDate={datasetBounds.minDate}
                                    maxDate={datasetBounds.maxDate}
                                    className="w-full sm:w-auto"
                                />
                                {metrics && (
                                    <span className="inline-flex items-center gap-1.5 rounded-md border border-border/60 bg-background/80 px-2.5 py-1.5 text-xs font-medium tabular-nums text-foreground">
                                        {formatCurrency(metrics[0].valueA / Math.max(1, aDays), { maximumFractionDigits: 0 })}
                                        <span className="text-[11px] font-normal text-muted-foreground">/ day</span>
                                    </span>
                                )}
                            </div>
                        </div>

                        {/* Center VS / Swap */}
                        <div className="flex items-center justify-center">
                            {comparisonMode === 'internal' ? (
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={handleSwapPeriods}
                                    title="Swap Period A and Period B"
                                    className="h-9 px-3 rounded-md text-xs font-semibold text-muted-foreground hover:text-foreground"
                                >
                                    <ArrowLeftRight className="mr-1.5 h-3.5 w-3.5" />
                                    VS
                                </Button>
                            ) : (
                                <div className="flex h-9 px-3 items-center justify-center rounded-md border border-border/70 bg-muted/40 text-xs font-semibold text-muted-foreground">
                                    VS
                                </div>
                            )}
                        </div>

                        {/* Period B Pod */}
                        <div className="rounded-md border border-border/70 bg-muted/20 p-4 space-y-2.5">
                            <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                    <span className="h-2.5 w-2.5 rounded-full bg-slate-400" />
                                    <Label className="text-xs font-semibold">
                                        {comparisonMode === 'internal' ? 'Period B (Baseline)' : `Benchmark (${externalName})`}
                                    </Label>
                                </div>
                                <span className="text-[11px] text-muted-foreground tabular-nums">
                                    {comparisonMode === 'internal'
                                        ? `${bDays}d · ${dataB.length} rows`
                                        : externalData.length > 0
                                          ? `${dataB.length} rows`
                                          : 'No file loaded'}
                                </span>
                            </div>
                            {comparisonMode === 'internal' ? (
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <DateRangePicker
                                        date={periodB}
                                        setDate={(r) => setPeriodBOverride(r, 'custom')}
                                        presets={datasetBounds.presets}
                                        minDate={datasetBounds.minDate}
                                        maxDate={datasetBounds.maxDate}
                                        align="end"
                                        className="w-full sm:w-auto"
                                    />
                                    {metrics && (
                                        <span className="inline-flex items-center gap-1.5 rounded-md border border-border/60 bg-background/80 px-2.5 py-1.5 text-xs font-medium tabular-nums text-foreground">
                                            {formatCurrency(metrics[0].valueB / Math.max(1, bDays), { maximumFractionDigits: 0 })}
                                            <span className="text-[11px] font-normal text-muted-foreground">/ day</span>
                                        </span>
                                    )}
                                </div>
                            ) : (
                                <div className="flex items-center gap-2">
                                    <label
                                        htmlFor="external-benchmark-file"
                                        className="flex flex-1 items-center justify-between gap-2 h-9 px-3 rounded-md border border-dashed border-border/80 bg-background hover:bg-muted/40 cursor-pointer text-xs transition-colors"
                                    >
                                        <span className="flex items-center gap-2 truncate text-muted-foreground">
                                            <Upload className="h-3.5 w-3.5 shrink-0" />
                                            <span className="truncate">
                                                {externalData.length > 0 ? `${externalName}.csv` : 'Upload benchmark CSV...'}
                                            </span>
                                        </span>
                                        <span className="shrink-0 px-2 py-0.5 rounded-md bg-muted border border-border/60 text-[11px] font-medium text-foreground">
                                            Browse
                                        </span>
                                    </label>
                                    <input
                                        id="external-benchmark-file"
                                        type="file"
                                        accept=".csv"
                                        onChange={handleExternalUpload}
                                        className="hidden"
                                    />
                                    {externalData.length > 0 && (
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="sm"
                                            className="h-9 px-2.5 rounded-md text-muted-foreground"
                                            onClick={() => {
                                                setExternalData([]);
                                                setExternalName('Competitor');
                                            }}
                                            title="Clear benchmark file"
                                        >
                                            <X className="h-3.5 w-3.5" />
                                        </Button>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                </CardContent>
            </Card>

            {(hasPeriodOverlap || hasDurationMismatch) && (
                <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-800 dark:text-amber-300">
                    <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                    <div className="space-y-0.5">
                        {hasPeriodOverlap && (
                            <p>
                                <strong>Overlapping Windows:</strong> Period A and Period B share calendar dates, so overlapping days are counted in both totals.
                            </p>
                        )}
                        {hasDurationMismatch && (
                            <p>
                                <strong>Unequal Lengths ({aDays}d vs {bDays}d):</strong> Compare the per-day run rates below alongside raw totals for an apples-to-apples comparison.
                            </p>
                        )}
                    </div>
                </div>
            )}

            {/* KPI Grid */}
            {comparisonMode === 'external' && externalData.length === 0 ? (
                <Card className="rounded-lg border-dashed">
                    <CardContent className="py-8 text-center space-y-1.5">
                        <p className="text-sm font-medium">Upload a benchmark CSV to compare against Period A</p>
                        <p className="text-xs text-muted-foreground">
                            Include <code className="font-mono">date</code> and <code className="font-mono">sales</code> (plus optional <code className="font-mono">revenue</code> and <code className="font-mono">product_id</code>) columns.
                        </p>
                    </CardContent>
                </Card>
            ) : metrics && (
                <div className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                        {metrics.map((m, i) => (
                            <Card key={i} className="rounded-lg border-border/70">
                                <CardContent className="pt-5 pb-5">
                                    <div className="flex justify-between items-start mb-2 gap-2">
                                        <p className="text-xs font-medium text-muted-foreground">{m.label}</p>
                                        <div
                                            className={cn(
                                                'flex items-center text-[11px] font-semibold px-2 py-0.5 rounded-full tabular-nums',
                                                m.percentChange >= 0
                                                    ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                                                    : 'bg-destructive/10 text-destructive'
                                            )}
                                        >
                                            {m.percentChange >= 0 ? <TrendingUp className="w-3 h-3 mr-1" /> : <TrendingDown className="w-3 h-3 mr-1" />}
                                            {Math.abs(m.percentChange).toFixed(1)}%
                                        </div>
                                    </div>
                                    <div className="text-2xl font-bold tabular-nums mb-1">{formatValue(m.valueA, m.format)}</div>
                                    <div className="text-xs text-muted-foreground flex items-center gap-1 tabular-nums">
                                        <span>vs {formatValue(m.valueB, m.format)}</span>
                                        <span className="text-muted-foreground/70">({comparisonMode === 'internal' ? 'Period B' : externalName})</span>
                                    </div>
                                    {hasDurationMismatch && m.label !== 'Avg Order Value' && (
                                        <div className="text-[11px] text-muted-foreground/80 mt-1 tabular-nums">
                                            {formatValue(m.valueA / Math.max(1, aDays), m.format)}/d vs{' '}
                                            {formatValue(m.valueB / Math.max(1, bDays), m.format)}/d
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        ))}
                    </div>

                    {/* Performance Insight */}
                    <AIInsights metrics={metrics} dataA={dataA} dataB={dataB} comparisonLabel={comparisonMode === 'internal' ? 'Period B' : externalName} />
                </div>
            )}

            {/* Charts Section */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Daily Trend Overlay */}
                <Card className="col-span-1 lg:col-span-2 rounded-lg border-border/70">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-base">Daily Revenue Trend</CardTitle>
                        <CardDescription>Day-aligned revenue curve across both comparison windows (Day 1 to Day N)</CardDescription>
                    </CardHeader>
                    <CardContent className="h-[360px]">
                        <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={chartData.lineData} margin={{ top: 12, right: 24, left: 16, bottom: 28 }}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                                <XAxis
                                    dataKey="day"
                                    tickFormatter={(val) => `D${val}`}
                                    tickLine={false}
                                    axisLine={false}
                                    tick={{ fontSize: 12 }}
                                    label={{ value: 'Day of Period', position: 'insideBottom', offset: -14, fontSize: 12 }}
                                />
                                <YAxis
                                    tickFormatter={(val) => `${symbol}${(val / 1000).toFixed(0)}k`}
                                    width={60}
                                    tickLine={false}
                                    axisLine={false}
                                    tick={{ fontSize: 12 }}
                                />
                                <Tooltip
                                    content={({ active, payload }) => {
                                        if (!active || !payload || payload.length === 0) return null;
                                        const point = payload[0]?.payload as {
                                            day: number;
                                            A: number;
                                            B: number;
                                            dateA?: string;
                                            dateB?: string;
                                        } | undefined;
                                        if (!point) return null;
                                        const labelB = comparisonMode === 'internal' ? 'Period B' : externalName;
                                        return (
                                            <div className="rounded-lg border border-border/70 bg-popover px-3 py-2 text-xs shadow-md space-y-1.5">
                                                <p className="font-semibold text-foreground">Day {point.day}</p>
                                                <div className="flex items-center justify-between gap-4">
                                                    <span className="flex items-center gap-1.5 text-muted-foreground">
                                                        <span className="h-2 w-2 rounded-full bg-[#2563eb]" />
                                                        Period A{point.dateA ? ` (${point.dateA})` : ''}
                                                    </span>
                                                    <span className="font-medium tabular-nums text-foreground">
                                                        {formatValue(point.A, 'currency')}
                                                    </span>
                                                </div>
                                                <div className="flex items-center justify-between gap-4">
                                                    <span className="flex items-center gap-1.5 text-muted-foreground">
                                                        <span className="h-2 w-2 rounded-full bg-[#94a3b8]" />
                                                        {labelB}{point.dateB ? ` (${point.dateB})` : ''}
                                                    </span>
                                                    <span className="font-medium tabular-nums text-foreground">
                                                        {formatValue(point.B, 'currency')}
                                                    </span>
                                                </div>
                                            </div>
                                        );
                                    }}
                                />
                                <Legend
                                    verticalAlign="top"
                                    align="right"
                                    height={36}
                                    iconType="circle"
                                    wrapperStyle={{ paddingBottom: '12px', fontSize: '12px' }}
                                />
                                <Line
                                    type="monotone"
                                    dataKey="A"
                                    name="Period A (Primary)"
                                    stroke="#2563eb"
                                    strokeWidth={2}
                                    dot={false}
                                />
                                <Line
                                    type="monotone"
                                    dataKey="B"
                                    name={comparisonMode === 'internal' ? 'Period B' : externalName}
                                    stroke="#94a3b8"
                                    strokeWidth={2}
                                    strokeDasharray="5 5"
                                    dot={false}
                                />
                            </LineChart>
                        </ResponsiveContainer>
                    </CardContent>
                </Card>

                {/* Revenue Comparison Chart */}
                <Card className="col-span-1 lg:col-span-1 rounded-lg border-border/70">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-base">Total Revenue</CardTitle>
                        <CardDescription>
                            {periodARangeLabel} ({aDays}d) vs {comparisonMode === 'internal' ? `${periodBRangeLabel} (${bDays}d)` : `${externalName} (${bDays}d)`}
                        </CardDescription>
                    </CardHeader>
                    <CardContent
                        className="h-[320px]"
                        onMouseMove={(e) => handleBarChartMouseMove('revenue', e)}
                        onMouseLeave={() => setHoveredBarPos(null)}
                    >
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={chartData.barData.length > 0 ? [chartData.barData[0]] : []} margin={{ top: 16, right: 20, left: 16, bottom: 8 }}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                                <XAxis dataKey="name" tick={false} axisLine={false} tickLine={false} />
                                <YAxis orientation="left" stroke="#2563eb" width={60} axisLine={false} tickLine={false} tickFormatter={(val) => new Intl.NumberFormat(locale, { notation: 'compact', compactDisplay: 'short' }).format(val)} />
                                <Tooltip
                                    shared={false}
                                    cursor={{ fill: 'transparent' }}
                                    position={
                                        hoveredBarPos?.chart === 'revenue'
                                            ? { x: hoveredBarPos.x, y: hoveredBarPos.y }
                                            : undefined
                                    }
                                    content={renderBarTooltip('Total Revenue', 'currency', '#2563eb')}
                                />
                                <Legend verticalAlign="top" align="right" height={32} iconType="circle" wrapperStyle={{ fontSize: '12px' }} />
                                <Bar dataKey="A" name="Period A" fill="#2563eb" radius={[4, 4, 0, 0]} barSize={60} />
                                <Bar dataKey="B" name={comparisonMode === 'internal' ? 'Period B' : externalName} fill="#94a3b8" radius={[4, 4, 0, 0]} barSize={60} />
                            </BarChart>
                        </ResponsiveContainer>
                    </CardContent>
                </Card>

                {/* Volume Comparison Chart */}
                <Card className="col-span-1 lg:col-span-1 rounded-lg border-border/70">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-base">Sales Volume (Units)</CardTitle>
                        <CardDescription>
                            {periodARangeLabel} ({aDays}d) vs {comparisonMode === 'internal' ? `${periodBRangeLabel} (${bDays}d)` : `${externalName} (${bDays}d)`}
                        </CardDescription>
                    </CardHeader>
                    <CardContent
                        className="h-[320px]"
                        onMouseMove={(e) => handleBarChartMouseMove('volume', e)}
                        onMouseLeave={() => setHoveredBarPos(null)}
                    >
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={chartData.barData.length > 1 ? [chartData.barData[1]] : []} margin={{ top: 16, right: 20, left: 16, bottom: 8 }}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                                <XAxis dataKey="name" tick={false} axisLine={false} tickLine={false} />
                                <YAxis orientation="left" stroke="#16a34a" width={60} axisLine={false} tickLine={false} tickFormatter={(val) => new Intl.NumberFormat(locale, { notation: 'compact', compactDisplay: 'short' }).format(val)} />
                                <Tooltip
                                    shared={false}
                                    cursor={{ fill: 'transparent' }}
                                    position={
                                        hoveredBarPos?.chart === 'volume'
                                            ? { x: hoveredBarPos.x, y: hoveredBarPos.y }
                                            : undefined
                                    }
                                    content={renderBarTooltip('Sales Volume (Units)', 'number', '#16a34a')}
                                />
                                <Legend verticalAlign="top" align="right" height={32} iconType="circle" wrapperStyle={{ fontSize: '12px' }} />
                                <Bar dataKey="A" name="Period A" fill="#16a34a" radius={[4, 4, 0, 0]} barSize={60} />
                                <Bar dataKey="B" name={comparisonMode === 'internal' ? 'Period B' : externalName} fill="#94a3b8" radius={[4, 4, 0, 0]} barSize={60} />
                            </BarChart>
                        </ResponsiveContainer>
                    </CardContent>
                </Card>
            </div>

            {/* Detailed Analysis Section */}
            <Card className="rounded-lg border-border/70">
                <CardHeader>
                    <CardTitle className="text-base">Detailed Analysis</CardTitle>
                    <CardDescription>
                        Breakdown by Product, Region, and Category · {periodARangeLabel} ({aDays}d) vs {comparisonMode === 'internal' ? `${periodBRangeLabel} (${bDays}d)` : `${externalName} (${bDays}d)`}
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <Tabs defaultValue="product">
                        <TabsList>
                            <TabsTrigger value="product">Products</TabsTrigger>
                            <TabsTrigger value="region">Regions</TabsTrigger>
                            <TabsTrigger value="category">Categories</TabsTrigger>
                        </TabsList>

                        <TabsContent value="product" className="mt-4">
                            <ComparisonTable
                                type="product"
                                dataA={dataA}
                                dataB={dataB}
                                formatValue={formatValue}
                                labelA={`Period A (${periodARangeLabel})`}
                                labelB={`${comparisonMode === 'internal' ? 'Period B' : externalName} (${periodBRangeLabel})`}
                            />
                        </TabsContent>
                        <TabsContent value="region" className="mt-4">
                            <ComparisonTable
                                type="region"
                                dataA={dataA}
                                dataB={dataB}
                                formatValue={formatValue}
                                labelA={`Period A (${periodARangeLabel})`}
                                labelB={`${comparisonMode === 'internal' ? 'Period B' : externalName} (${periodBRangeLabel})`}
                            />
                        </TabsContent>
                        <TabsContent value="category" className="mt-4">
                            <ComparisonTable
                                type="category"
                                dataA={dataA}
                                dataB={dataB}
                                formatValue={formatValue}
                                labelA={`Period A (${periodARangeLabel})`}
                                labelB={`${comparisonMode === 'internal' ? 'Period B' : externalName} (${periodBRangeLabel})`}
                            />
                        </TabsContent>
                    </Tabs>
                </CardContent>
            </Card>
                </>
            )}
        </div>
    );
}

// --- Sub-components ---

function ComparisonTable({ type, dataA, dataB, formatValue, labelA, labelB }: {
    type: 'product' | 'region' | 'category',
    dataA: SalesDataRow[],
    dataB: SalesDataRow[],
    formatValue: (val: number, fmt: 'currency' | 'number' | 'percent') => string,
    labelA?: string,
    labelB?: string,
}) {
    const [sortKey, setSortKey] = useState<'revenueA' | 'revenueB' | 'change'>('change');
    const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

    const aggregated = useMemo(() => {
        const map = new Map<string, { id: string, name: string, revenueA: number, revenueB: number }>();

        const getKey = (row: SalesDataRow) => {
            if (type === 'product') return row.product_id;
            if (type === 'region') return row.region;
            return row.product_category;
        };

        const getName = (row: SalesDataRow) => {
            if (type === 'product') return row.product_id; // Or product name if available
            if (type === 'region') return row.region;
            return row.product_category;
        };

        dataA.forEach(row => {
            const key = getKey(row);
            if (!map.has(key)) map.set(key, { id: key, name: getName(row), revenueA: 0, revenueB: 0 });
            map.get(key)!.revenueA += row.revenue;
        });

        dataB.forEach(row => {
            const key = getKey(row);
            if (!map.has(key)) map.set(key, { id: key, name: getName(row), revenueA: 0, revenueB: 0 });
            map.get(key)!.revenueB += row.revenue;
        });

        return Array.from(map.values()).map(item => ({
            ...item,
            change: item.revenueA - item.revenueB,
            percentChange: item.revenueB !== 0 ? ((item.revenueA - item.revenueB) / item.revenueB) * 100 : (item.revenueA > 0 ? 100 : 0)
        }));
    }, [dataA, dataB, type]);

    const sorted = useMemo(() => {
        return [...aggregated].sort((a, b) => {
            const valA = a[sortKey];
            const valB = b[sortKey];
            return sortDir === 'asc' ? (valA > valB ? 1 : -1) : (valA < valB ? 1 : -1);
        });
    }, [aggregated, sortKey, sortDir]);

    const handleSort = (key: 'revenueA' | 'revenueB' | 'change') => {
        if (sortKey === key) {
            setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
        } else {
            setSortKey(key);
            setSortDir('desc');
        }
    };


    const [limit, setLimit] = useState<number>(10);

    return (
        <div className="space-y-4">
            <div className="rounded-md border">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead className="w-[200px] capitalize">{type}</TableHead>
                            <TableHead className="text-right cursor-pointer hover:bg-muted/50" onClick={() => handleSort('revenueA')} title={labelA}>
                                Rev A {sortKey === 'revenueA' && (sortDir === 'asc' ? '↑' : '↓')}
                            </TableHead>
                            <TableHead className="text-right cursor-pointer hover:bg-muted/50" onClick={() => handleSort('revenueB')} title={labelB}>
                                Rev B {sortKey === 'revenueB' && (sortDir === 'asc' ? '↑' : '↓')}
                            </TableHead>
                            <TableHead className="text-right cursor-pointer hover:bg-muted/50" onClick={() => handleSort('change')}>
                                Change {sortKey === 'change' && (sortDir === 'asc' ? '↑' : '↓')}
                            </TableHead>
                            <TableHead className="text-right">% Change</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {sorted.slice(0, limit).map((item) => (
                            <TableRow
                                key={item.id}
                                title={`${item.name}: ${labelA ?? 'Period A'} ${formatValue(item.revenueA, 'currency')} vs ${labelB ?? 'Period B'} ${formatValue(item.revenueB, 'currency')}`}
                            >
                                <TableCell className="font-medium">{item.name}</TableCell>
                                <TableCell className="text-right">{formatValue(item.revenueA, 'currency')}</TableCell>
                                <TableCell className="text-right text-muted-foreground">{formatValue(item.revenueB, 'currency')}</TableCell>
                                <TableCell className={`text-right font-medium ${item.change >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                                    {item.change > 0 ? '+' : ''}{formatValue(item.change, 'currency')}
                                </TableCell>
                                <TableCell className="text-right">
                                    <Badge variant={item.percentChange >= 0 ? 'outline' : 'destructive'} className={item.percentChange >= 0 ? 'bg-green-50 text-green-700 border-green-200' : ''}>
                                        {item.percentChange > 0 ? '+' : ''}{item.percentChange.toFixed(1)}%
                                    </Badge>
                                </TableCell>
                            </TableRow>
                        ))}
                        {sorted.length === 0 && (
                            <TableRow>
                                <TableCell colSpan={5} className="h-24 text-center">No data available for this comparison.</TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>
            </div>

            {sorted.length > 10 && (
                <div className="flex justify-center gap-2">
                    {limit < sorted.length && (
                        <>
                            <Button variant="outline" size="sm" onClick={() => setLimit(prev => Math.min(prev + 10, sorted.length))}>
                                View More
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => setLimit(sorted.length)}>
                                Show All
                            </Button>
                        </>
                    )}
                    {limit > 10 && (
                        <Button variant="ghost" size="sm" onClick={() => setLimit(10)}>
                            Show Less
                        </Button>
                    )}
                </div>
            )}
        </div>
    );
}

function AIInsights({
    metrics,
    dataA,
    dataB,
    comparisonLabel,
}: {
    metrics: ComparisonMetric[];
    dataA: SalesDataRow[];
    dataB: SalesDataRow[];
    comparisonLabel: string;
}) {
    const { formatCurrency } = useCurrency();
    const movers = useMemo(() => {
        const byProduct = new Map<string, { a: number; b: number }>();
        dataA.forEach((r) => {
            const cur = byProduct.get(r.product_id) ?? { a: 0, b: 0 };
            cur.a += r.revenue;
            byProduct.set(r.product_id, cur);
        });
        dataB.forEach((r) => {
            const cur = byProduct.get(r.product_id) ?? { a: 0, b: 0 };
            cur.b += r.revenue;
            byProduct.set(r.product_id, cur);
        });
        const diffs = Array.from(byProduct.entries()).map(([id, v]) => ({ id, delta: v.a - v.b }));
        const topGainer = [...diffs].sort((x, y) => y.delta - x.delta).find((d) => d.delta > 0);
        const topDecliner = [...diffs].sort((x, y) => x.delta - y.delta).find((d) => d.delta < 0);
        return { topGainer, topDecliner };
    }, [dataA, dataB]);

    if (!metrics) return null;

    const revenue = metrics.find(m => m.label === 'Total Revenue');
    const sales = metrics.find(m => m.label === 'Units Sold');

    if (!revenue || !sales) return null;

    const isPositive = revenue.percentChange >= 0;
    const direction = isPositive ? 'increased' : 'decreased';

    return (
        <Card className="rounded-lg border-border/70 bg-muted/20">
            <CardContent className="pt-5 pb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3.5">
                    <div className={cn('p-2.5 rounded-md border shrink-0', isPositive ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400' : 'bg-destructive/10 border-destructive/30 text-destructive')}>
                        {isPositive ? <TrendingUp className="h-5 w-5" /> : <TrendingDown className="h-5 w-5" />}
                    </div>
                    <div className="space-y-1">
                        <h3 className="text-sm font-semibold">Performance Insight</h3>
                        <p className="text-xs text-muted-foreground leading-relaxed">
                            Revenue {direction} by <span className={cn('font-semibold tabular-nums', isPositive ? 'text-emerald-600 dark:text-emerald-400' : 'text-destructive')}>{Math.abs(revenue.percentChange).toFixed(1)}%</span>
                            {' '}(from {formatCurrency(revenue.valueB, { maximumFractionDigits: 0 })} in {comparisonLabel} to{' '}
                            {formatCurrency(revenue.valueA, { maximumFractionDigits: 0 })}), while unit volume {sales.percentChange >= 0 ? 'grew' : 'shrank'} by{' '}
                            <span className="font-medium tabular-nums">{Math.abs(sales.percentChange).toFixed(1)}%</span>.
                        </p>
                    </div>
                </div>
                {(movers.topGainer || movers.topDecliner) && (
                    <div className="flex flex-wrap sm:flex-nowrap gap-2 shrink-0 text-xs">
                        {movers.topGainer && (
                            <div className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5">
                                <span className="text-muted-foreground">Top Gainer: </span>
                                <span className="font-mono font-semibold">{movers.topGainer.id}</span>{' '}
                                <span className="text-emerald-600 dark:text-emerald-400 font-medium tabular-nums">
                                    +{formatCurrency(movers.topGainer.delta, { maximumFractionDigits: 0 })}
                                </span>
                            </div>
                        )}
                        {movers.topDecliner && (
                            <div className="rounded-md border border-destructive/30 bg-destructive/10 px-2.5 py-1.5">
                                <span className="text-muted-foreground">Top Decline: </span>
                                <span className="font-mono font-semibold">{movers.topDecliner.id}</span>{' '}
                                <span className="text-destructive font-medium tabular-nums">
                                    {formatCurrency(movers.topDecliner.delta, { maximumFractionDigits: 0 })}
                                </span>
                            </div>
                        )}
                    </div>
                )}
            </CardContent>
        </Card>
    );
}
