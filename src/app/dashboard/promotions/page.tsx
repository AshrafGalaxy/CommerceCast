'use client';

import { useState, useMemo } from 'react';
import {
  Bot,
  TrendingUp,
  AlertTriangle,
  Calculator,
  CheckCircle,
  ArrowRight,
  Download,
  Search,
  X,
} from 'lucide-react';
import {
  calculatePromotionMetrics,
  generatePromotionCards,
  type PromotionMetric,
  type SalesRecord,
  type PromotionCard,
} from '@/utils/promotion-engine';
import { useCurrency } from '@/contexts/currency-context';
import { simulatePromotion, type SimulationOutput } from '@/utils/promotion-simulator';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import useLocalStorage from '@/hooks/use-local-storage';
import { useToast } from '@/hooks/use-toast';
import { parseCommerceCsv } from '@/lib/csv-parser';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DatasetEmptyState, buildDemoSalesStorage } from '@/components/dataset-empty-state';
import { cn } from '@/lib/utils';

type SalesDataStorage = {
  currentData: string;
  history: unknown[];
};

type ForecastDataStorage = {
  forecastData: string;
};

type PastPromotion = {
  id: string;
  name: string;
  revenue_lift: number;
  roi: number;
  date: string;
  status: 'Active' | 'Completed';
};

function parseCsv(csv: string): SalesRecord[] {
  const { rows } = parseCommerceCsv(csv);
  return rows.map((r) => ({ ...r })) as unknown as SalesRecord[];
}

export default function PromotionsPage() {
  const { toast } = useToast();
  const { symbol, formatCurrency } = useCurrency();
  const [salesStorage, setSalesStorage] = useLocalStorage<SalesDataStorage>('sales-data', {
    currentData: '',
    history: [],
  });
  const [forecastStorage] = useLocalStorage<ForecastDataStorage>('forecast-data', {
    forecastData: '',
  });
  const [pastPromotions, setPastPromotions] = useLocalStorage<PastPromotion[]>('past-promotions', []);

  const historicalSalesData = salesStorage.currentData ?? '';
  const forecastData = forecastStorage.forecastData ?? '';

  const [selectedKPI, setSelectedKPI] = useState<string | null>(null);
  const [productQuery, setProductQuery] = useState('');

  // Builder State
  const [builderStep, setBuilderStep] = useState(1);
  const [promoGoal, setPromoGoal] = useState('');
  const [campaignName, setCampaignName] = useState('');
  const [selectedProducts, setSelectedProducts] = useState<string[]>([]);
  const [discountType, setDiscountType] = useState('percentage');
  const [discountValue, setDiscountValue] = useState(20);
  const [duration, setDuration] = useState(7);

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

  const kpiMetrics = useMemo(() => {
    if (pastPromotions.length === 0) return { total: 0, lift: '0.0', best: 'None yet', roi: '0.00' };

    const total = pastPromotions.length;
    const avgLift = pastPromotions.reduce((acc, p) => acc + p.revenue_lift, 0) / total;
    const avgRoi = pastPromotions.reduce((acc, p) => acc + p.roi, 0) / total;
    const best = [...pastPromotions].sort((a, b) => b.revenue_lift - a.revenue_lift)[0]?.name || 'None yet';

    return { total, lift: avgLift.toFixed(1), best, roi: avgRoi.toFixed(2) };
  }, [pastPromotions]);

  const handleExportPromotions = () => {
    if (pastPromotions.length === 0) return;

    import('@/utils/export-utils').then(({ exportToCSV }) => {
      exportToCSV(pastPromotions, `promotions_history_${new Date().toISOString().split('T')[0]}`);
      toast({
        title: 'Promotions Exported',
        description: 'Your campaign history CSV has been downloaded.',
      });
    });
  };

  const { promotionMetrics, promotionCards } = useMemo<{
    promotionMetrics: PromotionMetric[];
    promotionCards: PromotionCard[];
  }>(() => {
    if (!historicalSalesData) return { promotionMetrics: [], promotionCards: [] };

    try {
      const parsedSales = parseCsv(historicalSalesData);
      const productMap = new Map<string, number>();

      parsedSales.forEach((r) => {
        if (r.product_id) {
          const stock =
            r.stock_level !== undefined
              ? parseFloat(String(r.stock_level))
              : r.stock !== undefined
                ? parseFloat(String(r.stock))
                : undefined;

          if (stock !== undefined && !Number.isNaN(stock)) {
            productMap.set(r.product_id, stock);
          } else if (!productMap.has(r.product_id)) {
            productMap.set(r.product_id, 0);
          }
        }
      });

      const uniqueProducts = Array.from(
        new Set(parsedSales.map((r) => r.product_id).filter((id): id is string => !!id))
      );
      const inferredInventory = uniqueProducts.map((id) => ({
        product_id: id,
        quantity: productMap.get(id) || 0,
      }));

      const parsedForecast = forecastData ? JSON.parse(forecastData) : [];
      const metrics = calculatePromotionMetrics(parsedSales, inferredInventory, parsedForecast);
      return {
        promotionMetrics: metrics,
        promotionCards: generatePromotionCards(metrics),
      };
    } catch {
      return { promotionMetrics: [], promotionCards: [] };
    }
  }, [historicalSalesData, forecastData]);

  const filteredBuilderProducts = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    if (!q) return promotionMetrics;
    return promotionMetrics.filter(
      (p) =>
        p.product_id.toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q) ||
        p.status.toLowerCase().includes(q)
    );
  }, [promotionMetrics, productQuery]);

  const productPriceMap = useMemo(() => {
    const records = parseCsv(historicalSalesData);
    const totals = new Map<string, { rev: number; units: number }>();
    for (const r of records) {
      const pid = String(r.product_id || '').trim();
      const sales = Number(r.sales) || 0;
      const rev = Number((r as Record<string, unknown>).revenue) || 0;
      if (!pid || sales <= 0 || rev <= 0) continue;
      const cur = totals.get(pid) || { rev: 0, units: 0 };
      totals.set(pid, { rev: cur.rev + rev, units: cur.units + sales });
    }
    const map = new Map<string, number>();
    totals.forEach((v, k) => {
      if (v.units > 0) map.set(k, v.rev / v.units);
    });
    return map;
  }, [historicalSalesData]);

  const simulationResult = useMemo<SimulationOutput | null>(() => {
    if (selectedProducts.length === 0) return null;
    const productsForSim = promotionMetrics
      .filter((m) => selectedProducts.includes(m.product_id))
      .map((m) => ({
        id: m.product_id,
        price: productPriceMap.get(m.product_id) ?? 100,
        baseline_daily_sales: m.daily_velocity,
      }));

    return simulatePromotion({
      products: productsForSim,
      discount_percent: discountValue,
      duration_days: duration,
    });
  }, [selectedProducts, discountValue, duration, promotionMetrics, productPriceMap]);

  const handleLaunch = () => {
    if (!simulationResult) return;

    const projectedLiftPct = Math.round(
      ((1 + 2.5 * (discountValue / 100)) * (1 - discountValue / 100) - 1) * 100
    );

    const newPromo: PastPromotion = {
      id: Date.now().toString(),
      name: campaignName.trim() || `PROMO-${new Date().toLocaleDateString()}`,
      revenue_lift: projectedLiftPct,
      roi: simulationResult.roi,
      date: new Date().toISOString(),
      status: 'Active',
    };

    setPastPromotions([newPromo, ...pastPromotions]);
    setBuilderStep(1);
    setPromoGoal('');
    setCampaignName('');
    setSelectedProducts([]);
    toast({
      title: 'Promotion Launched',
      description: `${newPromo.name} is now active with ${newPromo.roi.toFixed(1)}x projected ROI.`,
    });
  };

  const handleCardClick = (card: PromotionCard) => {
    setPromoGoal(card.type === 'Clearance' ? 'clear_inventory' : 'boost_revenue');
    setCampaignName(card.title);
    setSelectedProducts(card.products);
    setBuilderStep(3);
    document.getElementById('promo-builder')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleToggleCampaignStatus = (id: string) => {
    setPastPromotions((prev) =>
      prev.map((p) =>
        p.id === id ? { ...p, status: p.status === 'Active' ? 'Completed' : 'Active' } : p
      )
    );
  };

  const handleDeleteCampaign = (id: string) => {
    setPastPromotions((prev) => prev.filter((p) => p.id !== id));
    toast({ title: 'Campaign Removed', description: 'Removed campaign from your promotions log.' });
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-12">
      {/* Unified Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight">Promotions</h1>
          <p className="text-sm text-muted-foreground">
            Plan, simulate, and track data-driven promotional campaigns.
          </p>
        </div>
        {pastPromotions.length > 0 && (
          <Button variant="outline" size="sm" onClick={handleExportPromotions} className="rounded-md w-fit">
            <Download className="h-3.5 w-3.5" />
            Export Campaigns CSV
          </Button>
        )}
      </div>

      {!historicalSalesData ? (
        <DatasetEmptyState
          title="No dataset for promotions"
          description="Upload a sales CSV in Data Sources or load the 60-day demo store dataset to surface overstock clearance and campaign lift opportunities."
          onLoadDemo={handleLoadDemoDataset}
        />
      ) : (
        <>
          {/* KPI Summary Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card
              className="rounded-lg border-border/70 cursor-pointer hover:bg-muted/40 transition-colors"
              onClick={() => setSelectedKPI('total')}
            >
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">Total Campaigns</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold tabular-nums">{kpiMetrics.total}</div>
                <p className="text-xs text-muted-foreground">Launched &amp; tracked</p>
              </CardContent>
            </Card>
            <Card
              className="rounded-lg border-border/70 cursor-pointer hover:bg-muted/40 transition-colors"
              onClick={() => setSelectedKPI('lift')}
            >
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">Avg Revenue Lift</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                  +{kpiMetrics.lift}%
                </div>
                <p className="text-xs text-muted-foreground">vs. baseline</p>
              </CardContent>
            </Card>
            <Card
              className="rounded-lg border-border/70 cursor-pointer hover:bg-muted/40 transition-colors"
              onClick={() => setSelectedKPI('best')}
            >
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">Best Campaign</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-xl font-bold truncate" title={kpiMetrics.best}>
                  {kpiMetrics.best}
                </div>
                <p className="text-xs text-muted-foreground">Highest projected lift</p>
              </CardContent>
            </Card>
            <Card
              className="rounded-lg border-border/70 cursor-pointer hover:bg-muted/40 transition-colors"
              onClick={() => setSelectedKPI('roi')}
            >
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">Avg ROI</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold tabular-nums text-primary">{kpiMetrics.roi}x</div>
                <p className="text-xs text-muted-foreground">Return on markdown cost</p>
              </CardContent>
            </Card>
          </div>

          {/* Recommended Opportunities */}
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Bot className="h-4 w-4 text-primary" />
              <h2 className="text-base font-semibold">Recommended Opportunities</h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {promotionCards.map((card, idx) => (
                <Card
                  key={`${card.title}-${idx}`}
                  className={cn(
                    'rounded-lg border-border/70 border-l-4 flex flex-col justify-between',
                    card.type === 'Clearance'
                      ? 'border-l-destructive'
                      : card.type === 'High Confidence'
                        ? 'border-l-emerald-500'
                        : 'border-l-primary'
                  )}
                >
                  <CardHeader className="pb-3">
                    <div className="flex justify-between items-center gap-2">
                      <Badge variant="outline" className="rounded-full text-xs">
                        {card.type}
                      </Badge>
                      <span className="text-xs font-medium text-muted-foreground tabular-nums">
                        {card.confidence}% conf.
                      </span>
                    </div>
                    <CardTitle className="text-base mt-2">{card.title}</CardTitle>
                    <CardDescription>{card.target}</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-1.5 text-xs text-muted-foreground">
                    <p>
                      <strong className="text-foreground">Reason:</strong> {card.reason}
                    </p>
                    <p>
                      <strong className="text-foreground">Action:</strong> {card.suggested_action}
                    </p>
                    <p className="text-emerald-600 dark:text-emerald-400 font-medium pt-1">
                      {card.expected_impact}
                    </p>
                  </CardContent>
                  <CardFooter>
                    <Button size="sm" className="w-full rounded-md" onClick={() => handleCardClick(card)}>
                      Create Promotion
                    </Button>
                  </CardFooter>
                </Card>
              ))}
              {promotionCards.length === 0 && (
                <Card className="md:col-span-3 rounded-lg border-dashed">
                  <CardContent className="py-8 text-center text-sm text-muted-foreground">
                    No automatic overstock or promotional opportunities triggered for the current dataset. Use the Builder below to model a custom campaign.
                  </CardContent>
                </Card>
              )}
            </div>
          </div>

          {/* Promotion Builder + Live Simulator */}
          <div id="promo-builder" className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            <div className="lg:col-span-2">
              <Card className="rounded-lg border-border/70">
                <CardHeader className="pb-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Builder
                  </p>
                  <CardTitle className="text-base">Promotion Builder</CardTitle>
                  <CardDescription>Step {builderStep} of 4</CardDescription>
                </CardHeader>
                <CardContent>
                  {builderStep === 1 && (
                    <div className="space-y-4">
                      <Label>Step 1: Select campaign objective</Label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <button
                          type="button"
                          onClick={() => setPromoGoal('boost_revenue')}
                          className={cn(
                            'p-4 border rounded-lg text-left transition-colors hover:bg-muted/40',
                            promoGoal === 'boost_revenue' ? 'border-primary bg-primary/5' : 'border-border/70'
                          )}
                        >
                          <TrendingUp className="h-5 w-5 mb-2 text-emerald-500" />
                          <h3 className="text-sm font-semibold">Boost Revenue</h3>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            Maximize sales volume for high-demand items.
                          </p>
                        </button>
                        <button
                          type="button"
                          onClick={() => setPromoGoal('clear_inventory')}
                          className={cn(
                            'p-4 border rounded-lg text-left transition-colors hover:bg-muted/40',
                            promoGoal === 'clear_inventory' ? 'border-primary bg-primary/5' : 'border-border/70'
                          )}
                        >
                          <AlertTriangle className="h-5 w-5 mb-2 text-destructive" />
                          <h3 className="text-sm font-semibold">Clear Inventory</h3>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            Liquidate slow-moving stock to free up working capital.
                          </p>
                        </button>
                      </div>
                      <div className="flex justify-end pt-2">
                        <Button size="sm" onClick={() => setBuilderStep(2)} disabled={!promoGoal} className="rounded-md">
                          Next Step <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  )}

                  {builderStep === 2 && (
                    <div className="space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Label>Step 2: Select products ({selectedProducts.length} selected)</Label>
                        <div className="flex items-center gap-1.5">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-7 px-2 text-xs rounded-md"
                            onClick={() =>
                              setSelectedProducts(
                                promotionMetrics
                                  .filter((p) => p.status === 'Overstock')
                                  .map((p) => p.product_id)
                              )
                            }
                          >
                            Select Overstocked
                          </Button>
                          {selectedProducts.length > 0 && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="h-7 px-2 text-xs rounded-md text-muted-foreground"
                              onClick={() => setSelectedProducts([])}
                            >
                              Clear
                            </Button>
                          )}
                        </div>
                      </div>

                      <div className="relative">
                        <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                        <Input
                          value={productQuery}
                          onChange={(e) => setProductQuery(e.target.value)}
                          placeholder="Search SKUs or categories..."
                          className="h-8 pl-8 text-xs"
                        />
                      </div>

                      <div className="border rounded-md p-3 max-h-60 overflow-y-auto space-y-2">
                        {filteredBuilderProducts.length === 0 ? (
                          <p className="py-4 text-center text-xs text-muted-foreground">
                            No products match &quot;{productQuery}&quot;.
                          </p>
                        ) : (
                          filteredBuilderProducts.map((p) => (
                            <div key={p.product_id} className="flex items-center space-x-2">
                              <Checkbox
                                id={p.product_id}
                                checked={selectedProducts.includes(p.product_id)}
                                onCheckedChange={(checked: boolean | 'indeterminate') => {
                                  if (checked === true) {
                                    setSelectedProducts((prev) => [...prev, p.product_id]);
                                  } else {
                                    setSelectedProducts((prev) => prev.filter((id) => id !== p.product_id));
                                  }
                                }}
                              />
                              <label
                                htmlFor={p.product_id}
                                className="flex-1 text-sm font-medium leading-none cursor-pointer flex items-center justify-between gap-2"
                              >
                                <span className="truncate">
                                  <span className="font-mono text-xs font-semibold">{p.product_id}</span>
                                  <span className="text-muted-foreground ml-2 text-xs">{p.category}</span>
                                </span>
                                <Badge
                                  variant={p.status === 'Overstock' ? 'destructive' : 'outline'}
                                  className="rounded-full text-[10px] px-1.5 py-0"
                                >
                                  {p.status}
                                </Badge>
                              </label>
                            </div>
                          ))
                        )}
                      </div>

                      <div className="flex justify-between pt-2">
                        <Button size="sm" variant="outline" onClick={() => setBuilderStep(1)} className="rounded-md">
                          Back
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => setBuilderStep(3)}
                          disabled={selectedProducts.length === 0}
                          className="rounded-md"
                        >
                          Next Step <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  )}

                  {builderStep === 3 && (
                    <div className="space-y-5">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <Label htmlFor="campaign-name">Campaign Name (Optional)</Label>
                          <Input
                            id="campaign-name"
                            value={campaignName}
                            onChange={(e) => setCampaignName(e.target.value)}
                            placeholder="e.g., Weekend Flash Sale"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label>Discount Strategy</Label>
                          <Select value={discountType} onValueChange={setDiscountType}>
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="percentage">Percentage Off (%)</SelectItem>
                              <SelectItem value="fixed">Fixed Amount Off ({symbol})</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label>Discount Value: {discountValue}%</Label>
                        <Slider
                          value={[discountValue]}
                          onValueChange={(v: number[]) => setDiscountValue(v[0])}
                          max={90}
                          step={5}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Duration: {duration} Days</Label>
                        <Slider
                          value={[duration]}
                          onValueChange={(v: number[]) => setDuration(v[0])}
                          min={1}
                          max={30}
                          step={1}
                        />
                      </div>
                      <div className="flex justify-between pt-2">
                        <Button size="sm" variant="outline" onClick={() => setBuilderStep(2)} className="rounded-md">
                          Back
                        </Button>
                        <Button size="sm" onClick={() => setBuilderStep(4)} className="rounded-md">
                          Next Step <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  )}

                  {builderStep === 4 && (
                    <div className="space-y-4 text-center py-4">
                      <CheckCircle className="h-10 w-10 text-emerald-500 mx-auto" />
                      <div className="space-y-1">
                        <h3 className="text-base font-semibold">Ready to Launch</h3>
                        <p className="text-xs text-muted-foreground">
                          Review the projected impact on the right before confirming{' '}
                          {campaignName.trim() || 'your campaign'}.
                        </p>
                      </div>
                      <div className="flex justify-center gap-3 pt-2">
                        <Button size="sm" variant="outline" onClick={() => setBuilderStep(3)} className="rounded-md">
                          Back
                        </Button>
                        <Button size="sm" onClick={handleLaunch} className="rounded-md">
                          Launch Promotion
                        </Button>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Simulator */}
            <Card className="rounded-lg border-border/70 bg-muted/20 sticky top-20">
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Calculator className="h-4 w-4 text-primary" />
                  Projected Impact
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {simulationResult ? (
                  <>
                    <div>
                      <p className="text-xs text-muted-foreground">Projected Revenue</p>
                      <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                        {formatCurrency(simulationResult.projected_revenue.min, { maximumFractionDigits: 0 })} –{' '}
                        {formatCurrency(simulationResult.projected_revenue.max, { maximumFractionDigits: 0 })}
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <p className="text-xs text-muted-foreground">Projected Units</p>
                        <div className="font-semibold tabular-nums">
                          {simulationResult.projected_units.min} – {simulationResult.projected_units.max}
                        </div>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Projected ROI</p>
                        <div className="font-semibold text-primary tabular-nums">{simulationResult.roi}x</div>
                      </div>
                    </div>
                    <div className="pt-3 border-t border-border/60 space-y-1.5 text-sm">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Discount Cost</span>
                        <span className="font-medium text-destructive tabular-nums">
                          {formatCurrency(simulationResult.cost_of_discount, { maximumFractionDigits: 0 })}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Net Profit Impact</span>
                        <span className="font-medium tabular-nums">
                          {formatCurrency(simulationResult.net_profit_impact.min, { maximumFractionDigits: 0 })} –{' '}
                          {formatCurrency(simulationResult.net_profit_impact.max, { maximumFractionDigits: 0 })}
                        </span>
                      </div>
                    </div>
                    <div className="rounded-md border border-primary/20 bg-primary/10 p-3 text-xs text-foreground/90">
                      <strong>Simulation Note:</strong>{' '}
                      {pastPromotions.length > 0
                        ? `Projected ROI (${simulationResult.roi}x) ${
                            simulationResult.roi >=
                            pastPromotions.reduce((s, p) => s + (p.roi || 0), 0) / pastPromotions.length
                              ? 'exceeds'
                              : 'is below'
                          } your ${pastPromotions.length}-campaign average.`
                        : `Modeled with ${discountValue}% discount elasticity over ${duration} days.`}
                    </div>
                  </>
                ) : (
                  <p className="text-center text-xs text-muted-foreground py-8">
                    Select products and discount parameters to simulate revenue &amp; ROI.
                  </p>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Inline Campaign Log */}
          <Card className="rounded-lg border-border/70">
            <CardHeader className="pb-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Campaigns
              </p>
              <CardTitle className="text-base">Campaign Log</CardTitle>
              <CardDescription>
                Manage launched campaigns, toggle status, or export performance history.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {pastPromotions.length === 0 ? (
                <p className="py-6 text-center text-xs text-muted-foreground">
                  No campaigns launched yet. Create one in the Promotion Builder above.
                </p>
              ) : (
                <div className="rounded-md border border-border/70 overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Campaign</TableHead>
                        <TableHead>Launched</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Lift</TableHead>
                        <TableHead className="text-right">ROI</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {pastPromotions.map((p) => (
                        <TableRow key={p.id}>
                          <TableCell className="font-medium">{p.name}</TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {new Date(p.date).toLocaleDateString()}
                          </TableCell>
                          <TableCell>
                            <button
                              type="button"
                              onClick={() => handleToggleCampaignStatus(p.id)}
                              title="Click to toggle status"
                            >
                              <Badge
                                variant={p.status === 'Active' ? 'default' : 'secondary'}
                                className="rounded-full cursor-pointer"
                              >
                                {p.status}
                              </Badge>
                            </button>
                          </TableCell>
                          <TableCell className="text-right font-medium text-emerald-600 dark:text-emerald-400 tabular-nums">
                            +{p.revenue_lift}%
                          </TableCell>
                          <TableCell className="text-right tabular-nums">{p.roi}x</TableCell>
                          <TableCell className="text-right">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              aria-label={`Delete ${p.name}`}
                              onClick={() => handleDeleteCampaign(p.id)}
                              className="h-7 px-2 text-muted-foreground hover:text-destructive rounded-md"
                            >
                              <X className="h-3.5 w-3.5" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}

      {/* KPI Breakdown Dialog */}
      <Dialog open={!!selectedKPI} onOpenChange={() => setSelectedKPI(null)}>
        <DialogContent className="max-w-2xl rounded-lg">
          <DialogHeader>
            <DialogTitle>
              {selectedKPI === 'total' && 'Promotion History'}
              {selectedKPI === 'lift' && 'Revenue Lift Analysis'}
              {selectedKPI === 'best' && 'Top Performing Campaigns'}
              {selectedKPI === 'roi' && 'Return on Investment (ROI) Breakdown'}
            </DialogTitle>
            <DialogDescription>
              {selectedKPI === 'total' && 'A complete log of all launched promotions.'}
              {selectedKPI === 'lift' && 'Extra revenue generated compared to baseline sales.'}
              {selectedKPI === 'best' && 'Your highest-lift campaigns ranked by performance.'}
              {selectedKPI === 'roi' && 'Efficiency calculated as Net Profit / Discount Cost.'}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {selectedKPI === 'total' && (
              <div className="border rounded-md">
                <div className="p-2 flex justify-end border-b bg-muted/30">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleExportPromotions}
                    disabled={pastPromotions.length === 0}
                    className="rounded-md"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export CSV
                  </Button>
                </div>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Lift</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pastPromotions.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={4} className="text-center text-muted-foreground">
                          No promotions yet.
                        </TableCell>
                      </TableRow>
                    ) : (
                      pastPromotions.map((p) => (
                        <TableRow key={p.id}>
                          <TableCell className="font-medium">{p.name}</TableCell>
                          <TableCell>{new Date(p.date).toLocaleDateString()}</TableCell>
                          <TableCell>
                            <Badge variant={p.status === 'Active' ? 'default' : 'secondary'} className="rounded-full">
                              {p.status}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right text-emerald-600 dark:text-emerald-400">
                            +{p.revenue_lift}%
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            )}

            {selectedKPI === 'lift' && (
              <div className="space-y-4">
                <div className="p-4 bg-muted/40 rounded-lg border border-border/60">
                  <h4 className="font-semibold text-sm mb-2">Formula</h4>
                  <code className="text-xs bg-background border border-border/70 p-2 rounded block font-mono">
                    Lift % = ((Projected Revenue - Baseline Revenue) / Baseline Revenue) * 100
                  </code>
                </div>
                <div className="space-y-2">
                  {pastPromotions.map((p) => (
                    <div key={p.id} className="flex justify-between items-center border-b border-border/50 pb-2 text-sm">
                      <span>{p.name}</span>
                      <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                        +{p.revenue_lift}%
                      </span>
                    </div>
                  ))}
                  {pastPromotions.length === 0 && (
                    <p className="text-muted-foreground text-sm">No campaign data logged yet.</p>
                  )}
                </div>
              </div>
            )}

            {selectedKPI === 'best' && (
              <div className="space-y-3">
                {pastPromotions.length === 0 ? (
                  <p className="text-muted-foreground text-sm">
                    Launch at least one campaign to rank your top performers.
                  </p>
                ) : (
                  [...pastPromotions]
                    .sort((a, b) => b.revenue_lift - a.revenue_lift)
                    .slice(0, 5)
                    .map((p, i) => (
                      <div key={p.id} className="flex items-center gap-4 border border-border/70 p-3 rounded-lg">
                        <div className="flex items-center justify-center w-8 h-8 rounded-full bg-primary/10 font-bold text-primary text-xs">
                          #{i + 1}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="font-medium truncate">{p.name}</div>
                          <div className="text-xs text-muted-foreground">
                            {new Date(p.date).toLocaleDateString()}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-semibold text-emerald-600 dark:text-emerald-400">
                            +{p.revenue_lift}% Lift
                          </div>
                          <div className="text-xs text-muted-foreground">{p.roi}x ROI</div>
                        </div>
                      </div>
                    ))
                )}
              </div>
            )}

            {selectedKPI === 'roi' && (
              <div className="space-y-4">
                <div className="p-4 bg-muted/40 rounded-lg border border-border/60">
                  <h4 className="font-semibold text-sm mb-2">Formula</h4>
                  <code className="text-xs bg-background border border-border/70 p-2 rounded block font-mono">
                    ROI = Net Profit from Promo / Discount Cost
                  </code>
                </div>
                <div className="space-y-2">
                  {pastPromotions.map((p) => (
                    <div key={p.id} className="flex justify-between items-center border-b border-border/50 pb-2 text-sm">
                      <span>{p.name}</span>
                      <span
                        className={cn(
                          'font-semibold',
                          p.roi >= 3
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : p.roi >= 1
                              ? 'text-primary'
                              : 'text-destructive'
                        )}
                      >
                        {p.roi}x
                      </span>
                    </div>
                  ))}
                  {pastPromotions.length === 0 && (
                    <p className="text-muted-foreground text-sm">No campaign data logged yet.</p>
                  )}
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
