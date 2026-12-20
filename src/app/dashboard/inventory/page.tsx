'use client';

import { useEffect, useMemo, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  AlertTriangle,
  Package,
  AlertCircle,
  TrendingUp,
  Search,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  ChevronDown,
  Download,
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { parseCommerceCsv } from '@/lib/csv-parser';
import {
  computeInventoryHealth,
  OVERSTOCK_DAYS_THRESHOLD,
  type SkuHealthItem,
} from '@/lib/inventory-health';
import useLocalStorage from '@/hooks/use-local-storage';
import { useCurrency } from '@/contexts/currency-context';
import { useToast } from '@/hooks/use-toast';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { DatasetEmptyState, buildDemoSalesStorage } from '@/components/dataset-empty-state';
import { InventorySkeleton } from '@/components/page-skeletons';
import { computeDatasetKey, isForecastValidForDataset, type StoredForecastPayload } from '@/lib/dataset-fingerprint';

type SalesDataStorage = {
  currentData: string;
  history: unknown[];
};

type ForecastDataStorage = StoredForecastPayload & {
  forecastData: string;
};

function SortIcon({
  column,
  sortConfig,
}: {
  column: keyof SkuHealthItem;
  sortConfig: { key: keyof SkuHealthItem; direction: 'asc' | 'desc' } | null;
}) {
  if (sortConfig?.key !== column) {
    return <ArrowUpDown className="ml-1.5 h-3.5 w-3.5 text-muted-foreground/50" />;
  }
  return sortConfig.direction === 'asc' ? (
    <ArrowUp className="ml-1.5 h-3.5 w-3.5 text-primary" />
  ) : (
    <ArrowDown className="ml-1.5 h-3.5 w-3.5 text-primary" />
  );
}

export default function InventoryPage() {
  const { toast } = useToast();
  const { formatCurrency } = useCurrency();
  const [salesStorage, setSalesStorage, isSalesHydrated] = useLocalStorage<SalesDataStorage>('sales-data', {
    currentData: '',
    history: [],
  });
  const [forecastStorage] = useLocalStorage<ForecastDataStorage>('forecast-data', {
    forecastData: '',
  });

  const parsedRows = useMemo(() => {
    if (!salesStorage.currentData) return [];
    return parseCommerceCsv(salesStorage.currentData).rows;
  }, [salesStorage.currentData]);

  const activeDatasetKey = useMemo(() => computeDatasetKey(parsedRows), [parsedRows]);

  const [filterState, setFilterState] = useState<{
    datasetKey: string;
    searchTerm: string;
    statusFilter: string;
    categoryFilter: string;
    visibleCount: number;
  }>({
    datasetKey: '',
    searchTerm: '',
    statusFilter: 'all',
    categoryFilter: 'all',
    visibleCount: 10,
  });

  const isSameFilterDataset = filterState.datasetKey === activeDatasetKey;
  const searchTerm = isSameFilterDataset ? filterState.searchTerm : '';
  const statusFilter = isSameFilterDataset ? filterState.statusFilter : 'all';
  const categoryFilter = isSameFilterDataset ? filterState.categoryFilter : 'all';
  const visibleCount = isSameFilterDataset ? filterState.visibleCount : 10;

  const setSearchTerm = (val: string) =>
    setFilterState((prev) => ({
      ...(prev.datasetKey === activeDatasetKey ? prev : { statusFilter: 'all', categoryFilter: 'all', visibleCount: 10 }),
      datasetKey: activeDatasetKey,
      searchTerm: val,
    }));
  const setStatusFilter = (val: string) =>
    setFilterState((prev) => ({
      ...(prev.datasetKey === activeDatasetKey ? prev : { searchTerm: '', categoryFilter: 'all', visibleCount: 10 }),
      datasetKey: activeDatasetKey,
      statusFilter: val,
    }));
  const setCategoryFilter = (val: string) =>
    setFilterState((prev) => ({
      ...(prev.datasetKey === activeDatasetKey ? prev : { searchTerm: '', statusFilter: 'all', visibleCount: 10 }),
      datasetKey: activeDatasetKey,
      categoryFilter: val,
    }));
  const setVisibleCount = (updater: number | ((prev: number) => number)) =>
    setFilterState((prev) => {
      const base = prev.datasetKey === activeDatasetKey ? prev : { searchTerm: '', statusFilter: 'all', categoryFilter: 'all', visibleCount: 10 };
      const nextCount = typeof updater === 'function' ? updater(base.visibleCount) : updater;
      return { ...base, datasetKey: activeDatasetKey, visibleCount: nextCount };
    });

  const [targetCoverDays, setTargetCoverDays] = useState(30);
  const [sortConfig, setSortConfig] = useState<{
    key: keyof SkuHealthItem;
    direction: 'asc' | 'desc';
  } | null>(null);

  const handleLoadDemoDataset = () => {
    const { currentData, history, recordCount } = buildDemoSalesStorage(
      (salesStorage?.history || []) as Array<{
        fileName: string;
        uploadDate: string;
        size: number;
        recordCount: number;
        data: string;
      }>
    );
    setSalesStorage({ currentData, history });
    window.dispatchEvent(new Event('commercecast:data-updated'));
    toast({
      title: 'Demo Dataset Loaded',
      description: `Loaded ${recordCount} records across 4 SKUs for instant testing.`,
    });
  };

  const { forecastTotal30d, useForecastShare } = useMemo(() => {
    if (!isForecastValidForDataset(forecastStorage, activeDatasetKey, { requireAggregate: true })) {
      return { forecastTotal30d: 0, useForecastShare: false };
    }

    try {
      const parsed = JSON.parse(forecastStorage.forecastData);
      if (!Array.isArray(parsed)) return { forecastTotal30d: 0, useForecastShare: false };
      const sum = parsed
        .slice(0, 30)
        .reduce((acc, row) => acc + (Number(row?.predicted_sales ?? row?.yhat ?? 0) || 0), 0);
      return { forecastTotal30d: sum, useForecastShare: sum > 0 };
    } catch {
      return { forecastTotal30d: 0, useForecastShare: false };
    }
  }, [forecastStorage, activeDatasetKey]);

  const inventoryData = useMemo<SkuHealthItem[]>(() => {
    if (parsedRows.length === 0) return [];
    return computeInventoryHealth(parsedRows, {
      targetCoverDays,
      forecastTotal30d,
      useForecastShare,
    });
  }, [parsedRows, targetCoverDays, forecastTotal30d, useForecastShare]);

  // Sync normalized inventory snapshot to localStorage for Reports
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem('inventory-data', JSON.stringify(inventoryData));
    } catch {
      // ignore storage quota errors
    }
  }, [inventoryData]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    inventoryData.forEach((item) => {
      if (item.category && item.category !== 'N/A') set.add(item.category);
    });
    return ['all', ...Array.from(set)];
  }, [inventoryData]);

  const filteredItems = useMemo(() => {
    const items = inventoryData.filter((item) => {
      const q = searchTerm.toLowerCase();
      const matchesSearch =
        item.product_id.toLowerCase().includes(q) || item.category.toLowerCase().includes(q);
      const matchesCategory = categoryFilter === 'all' || item.category === categoryFilter;

      if (!matchesSearch || !matchesCategory) return false;
      if (statusFilter === 'all') return true;
      if (statusFilter === 'overstock') return item.is_overstocked;

      const normalizedStatus = item.status.toLowerCase().replace(/\s+/g, '-');
      return normalizedStatus === statusFilter;
    });

    if (sortConfig) {
      items.sort((a, b) => {
        const aValue = a[sortConfig.key];
        const bValue = b[sortConfig.key];
        if (aValue < bValue) return sortConfig.direction === 'asc' ? -1 : 1;
        if (aValue > bValue) return sortConfig.direction === 'asc' ? 1 : -1;
        return 0;
      });
    }

    return items;
  }, [inventoryData, searchTerm, statusFilter, categoryFilter, sortConfig]);

  const handleSort = (key: keyof SkuHealthItem) => {
    setSortConfig((current) => {
      if (current?.key === key) {
        return { key, direction: current.direction === 'asc' ? 'desc' : 'asc' };
      }
      return { key, direction: 'asc' };
    });
  };

  const metrics = useMemo(() => {
    const lowStock = inventoryData.filter((i) => i.status === 'Low Stock').length;
    const outOfStock = inventoryData.filter((i) => i.status === 'Out of Stock').length;
    const overstock = inventoryData.filter((i) => i.is_overstocked).length;
    const totalStockValue = inventoryData.reduce((acc, i) => acc + i.stock_value, 0);
    return { lowStock, outOfStock, overstock, totalStockValue };
  }, [inventoryData]);

  const handleExportInventory = () => {
    if (filteredItems.length === 0) return;
    const exportRows = filteredItems.map((item) => ({
      'Product ID': item.product_id,
      Category: item.category,
      Status: item.status,
      'Stock Level': item.stock_level,
      'Reorder Point': item.reorder_point,
      '30d Demand': item.forecasted_demand_30d,
      'Daily Velocity': item.daily_sales_velocity.toFixed(2),
      'Days Supply': item.days_supply >= 999 ? '>999' : Math.round(item.days_supply),
      [`Suggested Reorder (${targetCoverDays}d)`]: item.suggested_reorder,
      'Stock Value': item.stock_value.toFixed(2),
    }));

    import('@/utils/export-utils').then(({ exportToCSV }) => {
      exportToCSV(exportRows, `inventory_restock_${new Date().toISOString().split('T')[0]}`);
    });
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight">Inventory &amp; Stock Alerts</h1>
          <p className="text-sm text-muted-foreground">
            Monitor SKU stockout risk, days of supply, and suggested replenishment quantities.
          </p>
        </div>
        {inventoryData.length > 0 && (
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportInventory}
            className="rounded-md w-fit"
          >
            <Download className="h-3.5 w-3.5" />
            Export Restock CSV
          </Button>
        )}
      </div>

      {!isSalesHydrated ? (
        <InventorySkeleton />
      ) : inventoryData.length === 0 ? (
        <DatasetEmptyState
          title="No inventory data yet"
          description="Upload a sales CSV with stock_level and reorder_point columns in Data Sources or load the 60-day demo store dataset."
          onLoadDemo={handleLoadDemoDataset}
        />
      ) : (
        <>
          {/* KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="rounded-lg border-border/70">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Low Stock Alerts</CardTitle>
                <AlertTriangle className="h-4 w-4 text-amber-500" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold tabular-nums">{metrics.lowStock}</div>
                <p className="text-xs text-muted-foreground">SKUs at or below reorder point</p>
              </CardContent>
            </Card>

            <Card className="rounded-lg border-border/70">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Out of Stock</CardTitle>
                <AlertCircle className="h-4 w-4 text-destructive" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold tabular-nums">{metrics.outOfStock}</div>
                <p className="text-xs text-muted-foreground">SKUs with 0 units remaining</p>
              </CardContent>
            </Card>

            <Card className="rounded-lg border-border/70">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Overstock Alerts</CardTitle>
                <Package className="h-4 w-4 text-primary" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold tabular-nums">{metrics.overstock}</div>
                <p className="text-xs text-muted-foreground">
                  Excess stock (&gt;{OVERSTOCK_DAYS_THRESHOLD} days supply)
                </p>
              </CardContent>
            </Card>

            <Card className="rounded-lg border-border/70">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Inventory Value</CardTitle>
                <TrendingUp className="h-4 w-4 text-emerald-500" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold tabular-nums">
                  {formatCurrency(metrics.totalStockValue, { compact: true })}
                </div>
                <p className="text-xs text-muted-foreground">Estimated value on hand (at cost)</p>
              </CardContent>
            </Card>
          </div>

          {/* Filters & Table */}
          <Card className="rounded-lg border-border/70">
            <CardHeader className="pb-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Stock Health
                  </p>
                  <CardTitle className="text-base">SKU Replenishment Matrix</CardTitle>
                  <CardDescription>
                    Sort by stock level, days of supply, or suggested reorder quantity based on your target coverage window.
                  </CardDescription>
                </div>
                {useForecastShare && (
                  <Badge variant="outline" className="rounded-full text-[11px] border-primary/30 bg-primary/5 text-primary">
                    Using 30d Forecast Demand
                  </Badge>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap gap-3 items-center justify-between">
                <div className="relative w-full sm:w-64">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                  <Input
                    placeholder="Search SKU or category..."
                    className="pl-8 h-9"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <Select value={categoryFilter} onValueChange={setCategoryFilter} disabled={categories.length <= 2}>
                    <SelectTrigger className="w-[160px]" aria-label="Filter by category">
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

                  <Select value={statusFilter} onValueChange={setStatusFilter}>
                    <SelectTrigger className="w-[155px]" aria-label="Filter by status">
                      <SelectValue placeholder="Filter by status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Statuses</SelectItem>
                      <SelectItem value="out-of-stock">Out of Stock</SelectItem>
                      <SelectItem value="low-stock">Low Stock</SelectItem>
                      <SelectItem value="in-stock">In Stock</SelectItem>
                      <SelectItem value="overstock">Overstocked</SelectItem>
                    </SelectContent>
                  </Select>

                  <Select
                    value={String(targetCoverDays)}
                    onValueChange={(v) => setTargetCoverDays(Number(v))}
                  >
                    <SelectTrigger className="w-[155px]" aria-label="Target stock coverage">
                      <SelectValue placeholder="Target Cover" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="14">14-Day Cover</SelectItem>
                      <SelectItem value="30">30-Day Cover</SelectItem>
                      <SelectItem value="45">45-Day Cover</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="rounded-md border border-border/70 overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Product ID</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead
                        className="text-right cursor-pointer hover:bg-muted/50 transition-colors"
                        onClick={() => handleSort('stock_level')}
                      >
                        <div className="flex items-center justify-end">
                          Stock <SortIcon column="stock_level" sortConfig={sortConfig} />
                        </div>
                      </TableHead>
                      <TableHead
                        className="text-right cursor-pointer hover:bg-muted/50 transition-colors"
                        onClick={() => handleSort('forecasted_demand_30d')}
                      >
                        <div className="flex items-center justify-end">
                          30d Demand <SortIcon column="forecasted_demand_30d" sortConfig={sortConfig} />
                        </div>
                      </TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead
                        className="text-right cursor-pointer hover:bg-muted/50 transition-colors"
                        onClick={() => handleSort('days_supply')}
                      >
                        <div className="flex items-center justify-end">
                          Days Supply <SortIcon column="days_supply" sortConfig={sortConfig} />
                        </div>
                      </TableHead>
                      <TableHead
                        className="text-right cursor-pointer hover:bg-muted/50 transition-colors"
                        onClick={() => handleSort('suggested_reorder')}
                      >
                        <div className="flex items-center justify-end">
                          Suggested Reorder <SortIcon column="suggested_reorder" sortConfig={sortConfig} />
                        </div>
                      </TableHead>
                      <TableHead
                        className="text-right cursor-pointer hover:bg-muted/50 transition-colors"
                        onClick={() => handleSort('stock_value')}
                      >
                        <div className="flex items-center justify-end">
                          Stock Value <SortIcon column="stock_value" sortConfig={sortConfig} />
                        </div>
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredItems.length > 0 ? (
                      filteredItems.slice(0, visibleCount).map((item) => (
                        <TableRow key={item.product_id}>
                          <TableCell className="font-medium font-mono text-xs">{item.product_id}</TableCell>
                          <TableCell>{item.category}</TableCell>
                          <TableCell className="text-right tabular-nums">{item.stock_level.toLocaleString()}</TableCell>
                          <TableCell className="text-right text-muted-foreground tabular-nums">
                            {item.forecasted_demand_30d.toLocaleString()}
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Badge
                                variant={item.status === 'Out of Stock' ? 'destructive' : 'outline'}
                                className={
                                  item.status === 'Low Stock'
                                    ? 'rounded-full border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400'
                                    : item.status === 'In Stock'
                                      ? 'rounded-full border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                                      : 'rounded-full'
                                }
                              >
                                {item.status}
                              </Badge>
                              {item.is_overstocked && (
                                <Badge
                                  variant="outline"
                                  className="rounded-full border-primary/25 bg-primary/10 text-primary"
                                >
                                  Overstock
                                </Badge>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {item.days_supply >= 999 ? '>999' : `${Math.round(item.days_supply)}d`}
                          </TableCell>
                          <TableCell className="text-right tabular-nums font-medium">
                            {item.suggested_reorder > 0 ? (
                              <span className="text-amber-600 dark:text-amber-400">
                                +{item.suggested_reorder.toLocaleString()}
                              </span>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {formatCurrency(item.stock_value)}
                          </TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow>
                        <TableCell colSpan={8} className="h-24 text-center text-sm text-muted-foreground">
                          No products match your current search or filters.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>

              {filteredItems.length > visibleCount && (
                <div className="flex justify-center gap-3 pt-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setVisibleCount((prev) => prev + 20)}
                    className="rounded-md"
                  >
                    View More <ChevronDown className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setVisibleCount(filteredItems.length)}
                    className="rounded-md"
                  >
                    View All ({filteredItems.length})
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
