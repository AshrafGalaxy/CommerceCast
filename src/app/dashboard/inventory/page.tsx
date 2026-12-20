'use client';

import { useState, useMemo } from 'react';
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
import useLocalStorage from '@/hooks/use-local-storage';
import { useCurrency } from '@/contexts/currency-context';
import { useToast } from '@/hooks/use-toast';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { DatasetEmptyState, buildDemoSalesStorage } from '@/components/dataset-empty-state';

type InventoryItem = {
  product_id: string;
  product_name: string;
  category: string;
  stock_level: number;
  reorder_point: number;
  unit_cost: number;
  stock_value: number;
  total_sales_window: number;
  daily_sales_velocity: number;
  days_supply: number;
  suggested_reorder: number;
  status: 'In Stock' | 'Low Stock' | 'Out of Stock';
  is_overstocked: boolean;
  stock_to_sales_ratio: number;
};

type SalesDataStorage = {
  currentData: string;
  history: unknown[];
};

function SortIcon({
  column,
  sortConfig,
}: {
  column: keyof InventoryItem;
  sortConfig: { key: keyof InventoryItem; direction: 'asc' | 'desc' } | null;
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
  const [salesStorage, setSalesStorage] = useLocalStorage<SalesDataStorage>('sales-data', {
    currentData: '',
    history: [],
  });
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [targetCoverDays, setTargetCoverDays] = useState(30);
  const [sortConfig, setSortConfig] = useState<{
    key: keyof InventoryItem;
    direction: 'asc' | 'desc';
  } | null>(null);
  const [visibleCount, setVisibleCount] = useState(10);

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

  const inventoryData = useMemo<InventoryItem[]>(() => {
    if (!salesStorage.currentData) return [];

    const { rows } = parseCommerceCsv(salesStorage.currentData);
    if (rows.length === 0) return [];

    const productMap = new Map<
      string,
      {
        stock: number;
        reorder: number;
        cost: number;
        cat: string;
        sales_window: number;
        revenue_window: number;
        latest_date: number;
      }
    >();

    let maxDate = 0;
    let minDate = Number.POSITIVE_INFINITY;
    rows.forEach((row) => {
      const t = new Date(row.date).getTime();
      if (!isNaN(t)) {
        if (t > maxDate) maxDate = t;
        if (t < minDate) minDate = t;
      }
    });

    const latestDateObj = maxDate > 0 ? new Date(maxDate) : new Date();
    const ninetyDaysAgo = new Date(latestDateObj);
    ninetyDaysAgo.setDate(latestDateObj.getDate() - 90);
    const windowStart = Math.max(ninetyDaysAgo.getTime(), Number.isFinite(minDate) ? minDate : 0);
    const observedSpanDays =
      maxDate > windowStart ? Math.max(1, Math.min(90, Math.round((maxDate - windowStart) / 86400000) + 1)) : 1;

    rows.forEach((row) => {
      const pid = row.product_id;
      if (!pid) return;

      const date = new Date(row.date).getTime() || 0;
      const sales = row.sales || 0;
      const revenue = row.revenue || 0;

      const current = productMap.get(pid) || {
        stock: 0,
        reorder: 30,
        cost: 0,
        cat: 'Uncategorized',
        sales_window: 0,
        revenue_window: 0,
        latest_date: 0,
      };

      if (date >= current.latest_date) {
        if (row.stock_level !== undefined) current.stock = row.stock_level;
        if (row.reorder_point !== undefined) current.reorder = row.reorder_point;
        if (row.unit_cost !== undefined) current.cost = row.unit_cost;
        if (row.product_category) current.cat = row.product_category;
        current.latest_date = date;
      }

      if (date >= ninetyDaysAgo.getTime()) {
        current.sales_window += sales;
        current.revenue_window += revenue;
      }

      productMap.set(pid, current);
    });

    return Array.from(productMap.entries()).map(([pid, data]) => {
      const dailySales = data.sales_window / observedSpanDays;
      const daysSupply = dailySales > 0 ? data.stock / dailySales : data.stock > 0 ? 999 : 0;
      const isOverstocked = daysSupply > 90 && data.stock > 0;

      const stockValue = data.stock * data.cost;
      const ratio = data.revenue_window > 0 ? stockValue / data.revenue_window : 0;

      let status: InventoryItem['status'] = 'In Stock';
      if (data.stock <= 0) status = 'Out of Stock';
      else if (data.stock <= data.reorder) status = 'Low Stock';

      const targetUnits = Math.ceil(dailySales * targetCoverDays);
      const suggestedReorder =
        status === 'Out of Stock' || status === 'Low Stock'
          ? Math.max(Math.max(1, data.reorder - data.stock), targetUnits - data.stock)
          : 0;

      return {
        product_id: pid,
        product_name: pid,
        category: data.cat,
        stock_level: data.stock,
        reorder_point: data.reorder,
        unit_cost: data.cost,
        stock_value: stockValue,
        total_sales_window: data.sales_window,
        daily_sales_velocity: dailySales,
        days_supply: daysSupply,
        suggested_reorder: Math.max(0, suggestedReorder),
        status,
        is_overstocked: isOverstocked,
        stock_to_sales_ratio: ratio,
      };
    });
  }, [salesStorage.currentData, targetCoverDays]);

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

  const handleSort = (key: keyof InventoryItem) => {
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

      {inventoryData.length === 0 ? (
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
                <p className="text-xs text-muted-foreground">Excess stock (&gt;90 days supply)</p>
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
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Stock Health
              </p>
              <CardTitle className="text-base">SKU Replenishment Matrix</CardTitle>
              <CardDescription>
                Sort by stock level, days of supply, or suggested reorder quantity based on your target coverage window.
              </CardDescription>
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
                        onClick={() => handleSort('reorder_point')}
                      >
                        <div className="flex items-center justify-end">
                          Reorder Pt <SortIcon column="reorder_point" sortConfig={sortConfig} />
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
                            {item.reorder_point.toLocaleString()}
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
