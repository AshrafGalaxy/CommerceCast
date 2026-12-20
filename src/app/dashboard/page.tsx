'use client';
import { useState, useEffect, useMemo, useCallback } from 'react';
import { ShoppingCart, Users, Activity, Filter, PieChart, TrendingUp, CreditCard, MapPin, RefreshCw, Scale, Download, Coins } from 'lucide-react';
import { KpiCard } from '@/components/dashboard/kpi-card';
import { SalesOverTime } from '@/components/dashboard/sales-over-time';
import { RecentSales } from '@/components/dashboard/recent-sales';
import { AIInsights } from '@/components/dashboard/ai-insights';
import useLocalStorage from '@/hooks/use-local-storage';
import { toast } from '@/hooks/use-toast';
import { useCurrency } from '@/contexts/currency-context';
import { DatasetEmptyState, buildDemoSalesStorage } from '@/components/dataset-empty-state';
import { DashboardSkeleton } from '@/components/page-skeletons';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { SalesByRegion } from '@/components/dashboard/sales-by-region';
import { SalesByAge } from '@/components/dashboard/sales-by-age';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { KPIDetailsDialog, KPIDetailData } from '@/components/dashboard/kpi-details-dialog';
import { DateRangePicker, type DateRangePreset } from '@/components/ui/date-range-picker';
import { DateRange } from 'react-day-picker';
import { addDays, format, subDays } from 'date-fns';


export type SalesDataRow = {
  date: string;
  sales: number;
  revenue: number;
  product_id: string;
  product_category: string;
  product_subcategory: string;
  customer_id: string;
  region: string;
  sub_region: string;
  payment_method: string;
  unit_cost: number;
  promotion_id: string;
  customer_age: number;
  customer_gender: string;
  stock_level?: number;
  reorder_point?: number;
  [key: string]: unknown;
};

type SalesDataStorage = {
  currentData: string;
  history: unknown[];
};

const allMonths = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];


import { parseCommerceCsv } from '@/lib/csv-parser';

function parseCsv(csv: string): { data: SalesDataRow[], companyName: string | null } {
  const { rows, companyName, missingRequired } = parseCommerceCsv(csv);
  if (missingRequired.length > 0 && rows.length === 0) {
    return { data: [], companyName };
  }

  const parsedData: SalesDataRow[] = rows.map((row) => ({
    date: row.date,
    sales: row.sales,
    revenue: row.revenue ?? 0,
    product_id: row.product_id,
    product_category: row.product_category || 'N/A',
    product_subcategory: row.product_sub_category || 'N/A',
    customer_id: row.customer_id || 'N/A',
    region: row.region || 'N/A',
    sub_region: row.sub_region || 'N/A',
    payment_method: row.payment_method || 'N/A',
    unit_cost: row.unit_cost ?? 0,
    promotion_id: row.promotion_id || 'N/A',
    customer_age: row.customer_age ?? 0,
    customer_gender: row.customer_gender || 'N/A',
    stock_level: row.stock_level ?? 0,
    reorder_point: row.reorder_point ?? 0,
  }));

  return { data: parsedData, companyName };
}


function aggregateMonthly(data: SalesDataRow[]) {
  const years = new Set<number>();
  data.forEach((item) => {
    const [y] = item.date.split('-').map(Number);
    if (y) years.add(y);
  });

  if (data.length === 0) return [];

  const bucketMap = new Map<string, { name: string; sales: number; revenue: number }>();
  if (years.size > 1) {
    data.forEach((item) => {
      const [y, m] = item.date.split('-').map(Number);
      if (!y || !m || m < 1 || m > 12) return;
      const ym = `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}`;
      if (!bucketMap.has(ym)) {
        bucketMap.set(ym, {
          name: `${allMonths[m - 1]} '${String(y).slice(-2)}`,
          sales: 0,
          revenue: 0,
        });
      }
      const entry = bucketMap.get(ym)!;
      entry.sales += item.sales || 0;
      entry.revenue += item.revenue || 0;
    });
    return Array.from(bucketMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, v]) => v);
  }

  let minMonth = 12;
  let maxMonth = 1;
  data.forEach((item) => {
    const [, m] = item.date.split('-').map(Number);
    if (m >= 1 && m <= 12) {
      if (m < minMonth) minMonth = m;
      if (m > maxMonth) maxMonth = m;
    }
  });
  if (minMonth > maxMonth) return [];

  for (let m = minMonth; m <= maxMonth; m++) {
    const label = allMonths[m - 1];
    bucketMap.set(label, { name: label, sales: 0, revenue: 0 });
  }

  data.forEach((item) => {
    const [, m] = item.date.split('-').map(Number);
    if (m >= 1 && m <= 12) {
      const entry = bucketMap.get(allMonths[m - 1]);
      if (entry) {
        entry.sales += item.sales || 0;
        entry.revenue += item.revenue || 0;
      }
    }
  });

  return Array.from(bucketMap.values());
}

function aggregateSalesByGeneric(
  data: SalesDataRow[],
  key: keyof SalesDataRow,
  valueKey: 'sales' | 'revenue' = 'sales'
) {
  if (!data || data.length === 0) return [];
  const regionSales = data.reduce((acc, item) => {
    const rawKey = item[key];
    const itemKey = rawKey !== undefined && rawKey !== null ? String(rawKey) : '';
    if (itemKey && itemKey !== 'N/A') {
      if (!acc[itemKey]) {
        acc[itemKey] = { name: itemKey, value: 0 };
      }
      acc[itemKey].value += (valueKey === 'revenue' ? item.revenue : item.sales) || 0;
    }
    return acc;
  }, {} as Record<string, { name: string; value: number }>);

  return Object.values(regionSales).sort((a, b) => b.value - a.value);
}


function getRecentSales(data: SalesDataRow[], formatCurrency: (amount: number) => string) {
  if (!data || data.length === 0) return [];

  return [...data]
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 500)
    .map((sale, index) => {
      const customerName = sale.customer_id && sale.customer_id !== 'N/A' ? sale.customer_id : 'Anonymous';
      // simple hash to get a unique number for picsum seed
      const seed = customerName.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0) + index;
      return {
        name: customerName,
        gender: sale.customer_gender,
        age: sale.customer_age,
        category: sale.product_category,
        region: sale.region,
        product: sale.product_id,
        payment_method: sale.payment_method !== 'N/A' ? sale.payment_method : undefined,
        date: sale.date,
        amount: formatCurrency(sale.revenue || 0),
        avatar: `https://picsum.photos/seed/${seed}/40/40`,
      }
    });
}


export default function DashboardPage() {
  const [salesStorage, setSalesStorage, isSalesHydrated] = useLocalStorage<SalesDataStorage>('sales-data', { currentData: '', history: [] });
  const [dataSourceStatus, setDataSourceStatus] = useState<'empty' | 'synced'>('empty');
  const [companyName, setCompanyName] = useState<string | null>(null);
  const { formatCurrency, symbol } = useCurrency();

  const [allData, setAllData] = useState<SalesDataRow[]>([]);

  const [timeRangeFilter, setTimeRangeFilter] = useState('all');
  const [dateRangeOverride, setDateRangeOverride] = useState<DateRange | undefined>(undefined);
  const [regionFilter, setRegionFilter] = useState('all');
  const [subregionFilter, setSubregionFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [subcategoryFilter, setSubcategoryFilter] = useState('all');
  const [paymentMethodFilter, setPaymentMethodFilter] = useState('all');

  const [selectedKPI, setSelectedKPI] = useState<KPIDetailData | null>(null);
  const [isKPIDialogOpen, setIsKPIDialogOpen] = useState(false);

  // Customer Insights & Financial Cost Assumptions (persisted locally)
  const [costInputs, setCostInputs] = useLocalStorage<{ marketingSpend: number; fixedCosts: number }>(
    'commercecast-cost-inputs',
    { marketingSpend: 0, fixedCosts: 0 }
  );
  const marketingSpend = costInputs?.marketingSpend || 0;
  const fixedCosts = costInputs?.fixedCosts || 0;



  const refreshData = useCallback((force: boolean = false) => {
    let currentData = salesStorage?.currentData;

    if (force) {
      try {
        const item = window.localStorage.getItem('sales-data');
        if (item) {
          const parsed = JSON.parse(item);
          currentData = parsed.currentData;
        }
      } catch (e) {
        console.error("Error forcing reload from local storage", e);
      }
    }

    let parsedData: SalesDataRow[] = [];
    let parsedCompanyName: string | null = null;
    if (currentData) {
      try {
        const result = parseCsv(currentData);
        parsedData = result.data;
        parsedCompanyName = result.companyName;
      } catch (error) {
        console.warn("Failed to parse CSV data:", error);
        toast({
          variant: 'destructive',
          title: 'Could Not Load Dataset',
          description: 'Your saved file could not be read. Upload a new dataset or load the demo dataset.',
        });
        parsedData = [];
      }
    }

    if (parsedData.length > 0) {
      setAllData(parsedData);
      setDataSourceStatus('synced');
      setCompanyName(parsedCompanyName);
    } else {
      setAllData([]);
      setDataSourceStatus('empty');
      setCompanyName(null);
    }
    setRegionFilter('all');
    setSubregionFilter('all');
    setCategoryFilter('all');
    setSubcategoryFilter('all');
    setPaymentMethodFilter('all');
    setTimeRangeFilter('all');
    setDateRangeOverride(undefined);
  }, [salesStorage]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      refreshData();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [refreshData]);

  const datasetBounds = useMemo(() => {
    if (allData.length === 0) {
      return {
        minDate: undefined as Date | undefined,
        maxDate: undefined as Date | undefined,
        defaultRange: undefined as DateRange | undefined,
        presets: [] as DateRangePreset[],
      };
    }
    let minStr = allData[0].date;
    let maxStr = allData[0].date;
    for (const r of allData) {
      if (r.date < minStr) minStr = r.date;
      if (r.date > maxStr) maxStr = r.date;
    }
    const parseLocal = (ymd: string) => {
      const [y, m, d] = ymd.split('-').map(Number);
      return y && m && d ? new Date(y, m - 1, d) : new Date(ymd);
    };
    const minDate = parseLocal(minStr);
    const maxDate = parseLocal(maxStr);
    const spanDays =
      Math.round(
        (Date.UTC(maxDate.getFullYear(), maxDate.getMonth(), maxDate.getDate()) -
          Date.UTC(minDate.getFullYear(), minDate.getMonth(), minDate.getDate())) /
          86400000
      ) + 1;
    const rawStart = subDays(maxDate, 29);
    const defaultRange: DateRange = {
      from: rawStart < minDate ? minDate : rawStart,
      to: maxDate,
    };
    const presets: DateRangePreset[] = [];
    if (spanDays >= 7) presets.push({ label: 'Last 7 days', range: { from: subDays(maxDate, 6), to: maxDate } });
    if (spanDays >= 14) presets.push({ label: 'Last 14 days', range: { from: subDays(maxDate, 13), to: maxDate } });
    if (spanDays >= 30) presets.push({ label: 'Last 30 days', range: { from: subDays(maxDate, 29), to: maxDate } });
    presets.push({ label: 'Full Dataset', range: { from: minDate, to: maxDate } });
    return { minDate, maxDate, defaultRange, presets };
  }, [allData]);

  const dateRange = dateRangeOverride ?? datasetBounds.defaultRange;

  const datasetMaxDateStr = useMemo(() => {
    if (allData.length === 0) return '';
    let maxStr = allData[0].date;
    for (const r of allData) {
      if (r.date > maxStr) maxStr = r.date;
    }
    return maxStr;
  }, [allData]);

  const filteredData = useMemo(() => {
    let data = allData;

    if (timeRangeFilter !== 'all') {
      if (timeRangeFilter === 'custom' && dateRange?.from && dateRange?.to) {
        const fromStr = format(dateRange.from, 'yyyy-MM-dd');
        const toStr = format(dateRange.to, 'yyyy-MM-dd');
        const [start, end] = fromStr <= toStr ? [fromStr, toStr] : [toStr, fromStr];
        data = data.filter(d => d.date >= start && d.date <= end);
      } else if (timeRangeFilter !== 'custom' && datasetMaxDateStr) {
        const days = parseInt(timeRangeFilter, 10);
        const [y, m, day] = datasetMaxDateStr.split('-').map(Number);
        const anchorDate = y && m && day ? new Date(y, m - 1, day) : new Date(datasetMaxDateStr);
        const cutoffStr = format(subDays(anchorDate, Math.max(0, days - 1)), 'yyyy-MM-dd');
        data = data.filter(d => d.date >= cutoffStr && d.date <= datasetMaxDateStr);
      }
    }

    if (regionFilter !== 'all') {
      data = data.filter(d => d.region === regionFilter);
    }
    if (subregionFilter !== 'all') {
      data = data.filter(d => d.sub_region === subregionFilter);
    }
    if (categoryFilter !== 'all') {
      data = data.filter(d => d.product_category === categoryFilter);
    }
    if (subcategoryFilter !== 'all') {
      data = data.filter(d => d.product_subcategory === subcategoryFilter);
    }
    if (paymentMethodFilter !== 'all') {
      data = data.filter(d => d.payment_method === paymentMethodFilter);
    }
    return data;
  }, [regionFilter, subregionFilter, categoryFilter, subcategoryFilter, paymentMethodFilter, timeRangeFilter, dateRange, allData, datasetMaxDateStr]);

  const { regions, subregions, categories, subcategories, paymentMethods } = useMemo(() => {
    const regionSet = new Set<string>();
    const subregionSet = new Set<string>();
    const categorySet = new Set<string>();
    const subcategorySet = new Set<string>();
    const paymentMethodSet = new Set<string>();

    allData.forEach(d => {
      if (d.region && d.region !== 'N/A') regionSet.add(d.region);
      if (d.sub_region && d.sub_region !== 'N/A') subregionSet.add(d.sub_region);
      if (d.product_category && d.product_category !== 'N/A') categorySet.add(d.product_category);
      if (d.product_subcategory && d.product_subcategory !== 'N/A') subcategorySet.add(d.product_subcategory);
      if (d.payment_method && d.payment_method !== 'N/A') paymentMethodSet.add(d.payment_method);
    });
    return {
      regions: ['all', ...Array.from(regionSet)],
      subregions: ['all', ...Array.from(subregionSet)],
      categories: ['all', ...Array.from(categorySet)],
      subcategories: ['all', ...Array.from(subcategorySet)],
      paymentMethods: ['all', ...Array.from(paymentMethodSet)]
    };
  }, [allData]);

  const { totalRevenue, totalSales, customerIds, transactionCount } = useMemo(() => {
    return filteredData.reduce((acc, item) => {
      acc.totalRevenue += item.revenue || 0;
      acc.totalSales += item.sales || 0;
      if (item.customer_id && item.customer_id !== 'N/A') acc.customerIds.add(item.customer_id);
      acc.transactionCount += 1;
      return acc;
    }, { totalRevenue: 0, totalSales: 0, customerIds: new Set() as Set<string>, transactionCount: 0 });
  }, [filteredData]);

  const newCustomers = customerIds.size;
  const averageSaleValue = transactionCount > 0 ? totalRevenue / transactionCount : 0;

  const salesOverTimeData = useMemo(() => aggregateMonthly(filteredData), [filteredData]);
  const salesByRegionData = useMemo(() => aggregateSalesByGeneric(filteredData, 'region'), [filteredData]);
  const salesBySubRegionData = useMemo(() => aggregateSalesByGeneric(filteredData, 'sub_region'), [filteredData]);
  const paymentMethodData = useMemo(() => aggregateSalesByGeneric(filteredData, 'payment_method'), [filteredData]);
  const recentSales = useMemo(() => getRecentSales(filteredData, formatCurrency), [filteredData, formatCurrency]);

  const kpiTrends = useMemo(() => {
    if (filteredData.length < 2) {
      return {
        revenue: 'Total revenue in selected range',
        sales: 'Total units sold in selected range',
        customers: 'Unique customers in selected range',
      };
    }

    let minStr = filteredData[0].date;
    let maxStr = filteredData[0].date;
    for (const r of filteredData) {
      if (r.date < minStr) minStr = r.date;
      if (r.date > maxStr) maxStr = r.date;
    }
    if (!minStr || !maxStr || minStr === maxStr) {
      return {
        revenue: 'Total revenue on selected date',
        sales: 'Total units sold on selected date',
        customers: 'Unique customers on selected date',
      };
    }

    const parseLocal = (ymd: string) => {
      const [y, m, d] = ymd.split('-').map(Number);
      return y && m && d ? new Date(y, m - 1, d) : new Date(ymd);
    };
    const minD = parseLocal(minStr);
    const maxD = parseLocal(maxStr);
    const spanDays =
      Math.round(
        (Date.UTC(maxD.getFullYear(), maxD.getMonth(), maxD.getDate()) -
          Date.UTC(minD.getFullYear(), minD.getMonth(), minD.getDate())) /
          86400000
      ) + 1;
    const midDateStr = format(addDays(minD, Math.floor(spanDays / 2)), 'yyyy-MM-dd');

    const prev = filteredData.filter((r) => r.date < midDateStr);
    const curr = filteredData.filter((r) => r.date >= midDateStr);

    const prevRev = prev.reduce((s, r) => s + (r.revenue || 0), 0);
    const currRev = curr.reduce((s, r) => s + (r.revenue || 0), 0);
    const prevSales = prev.reduce((s, r) => s + (r.sales || 0), 0);
    const currSales = curr.reduce((s, r) => s + (r.sales || 0), 0);
    const prevCust = new Set(prev.map((r) => r.customer_id).filter((id) => id && id !== 'N/A')).size;
    const currCust = new Set(curr.map((r) => r.customer_id).filter((id) => id && id !== 'N/A')).size;

    const fmtPct = (c: number, p: number) => {
      if (p <= 0) return 'No prior period baseline';
      const pct = ((c - p) / p) * 100;
      return `${pct >= 0 ? '+' : ''}${pct.toFixed(1)}% vs prior half`;
    };
    const custDiff = currCust - prevCust;
    return {
      revenue: fmtPct(currRev, prevRev),
      sales: fmtPct(currSales, prevSales),
      customers: `${custDiff >= 0 ? '+' : ''}${custDiff} vs prior half`,
    };
  }, [filteredData]);

  const salesByGenderData = useMemo(() => aggregateSalesByGeneric(filteredData, 'customer_gender'), [filteredData]);

  const salesByAgeGroupData = useMemo(() => {
    if (filteredData.length === 0) return [];

    const ageGroups: Record<string, number> = {
      '18-25': 0,
      '26-35': 0,
      '36-45': 0,
      '46-55': 0,
      '55+': 0
    };

    filteredData.forEach(item => {
      const age = item.customer_age;
      if (age) {
        if (age >= 18 && age <= 25) ageGroups['18-25'] += item.sales || 0;
        else if (age >= 26 && age <= 35) ageGroups['26-35'] += item.sales || 0;
        else if (age >= 36 && age <= 45) ageGroups['36-45'] += item.sales || 0;
        else if (age >= 46 && age <= 55) ageGroups['46-55'] += item.sales || 0;
        else if (age > 55) ageGroups['55+'] += item.sales || 0;
      }
    });

    return Object.entries(ageGroups).map(([name, value]) => ({ name, value }));
  }, [filteredData]);

  const customerInsights = useMemo(() => {
    if (filteredData.length === 0) return { clv: 0, repeatRate: 0, churnRate: 0, frequency: 0, cac: 0 };

    const validCustomerRows = filteredData.filter(d => d.customer_id && d.customer_id !== 'N/A');
    const uniqueCustomers = new Set(validCustomerRows.map(d => d.customer_id));
    const totalCustomers = uniqueCustomers.size;

    // CLV
    const validCustomerRevenue = validCustomerRows.reduce((s, r) => s + (r.revenue || 0), 0);
    const clv = totalCustomers > 0 ? validCustomerRevenue / totalCustomers : 0;

    // Repeat Rate & Frequency
    const customerCounts = validCustomerRows.reduce((acc, curr) => {
      acc[curr.customer_id] = (acc[curr.customer_id] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const repeatCustomers = Object.values(customerCounts).filter(count => count > 1).length;
    const repeatRate = totalCustomers > 0 ? (repeatCustomers / totalCustomers) * 100 : 0;
    const frequency = totalCustomers > 0 ? validCustomerRows.length / totalCustomers : 0;

    // Churn Rate & CAC anchored to latest date in filteredData
    let latestFilteredStr = filteredData[0]?.date || datasetMaxDateStr;
    for (const d of filteredData) {
      if (d.date > latestFilteredStr) latestFilteredStr = d.date;
    }
    const [ly, lm, ld] = latestFilteredStr.split('-').map(Number);
    const anchorDate = ly && lm && ld ? new Date(ly, lm - 1, ld) : new Date();
    const thirtyDaysAgoStr = format(subDays(anchorDate, 29), 'yyyy-MM-dd');

    const activeRecent = new Set(
      filteredData.filter(d => d.date >= thirtyDaysAgoStr && d.customer_id && d.customer_id !== 'N/A').map(d => d.customer_id)
    );
    const inactiveCount = totalCustomers - activeRecent.size;
    const churnRate = totalCustomers > 0 ? (inactiveCount / totalCustomers) * 100 : 0;

    // CAC using unique customers active in the anchored 30-day window
    const recentCustomerCount = activeRecent.size;
    const cac = recentCustomerCount > 0 ? marketingSpend / recentCustomerCount : 0;

    return { clv, repeatRate, frequency, churnRate, cac, recentCustomerCount };
  }, [filteredData, marketingSpend, datasetMaxDateStr]);

  const handleKPIClick = (kpi: string) => {
    let data: KPIDetailData | null = null;

    if (kpi === 'revenue') {
      const rankedProducts = aggregateSalesByGeneric(filteredData, 'product_id', 'revenue');
      const topProducts = rankedProducts.slice(0, 5);
      const bottomProducts = [...rankedProducts].reverse().slice(0, 5);
      const topCategories = aggregateSalesByGeneric(filteredData, 'product_category', 'revenue').slice(0, 5);

      data = {
        title: 'Total Revenue',
        value: formatCurrency(totalRevenue),
        formula: 'Sum of (Sales * Unit Price) for all records in the selected period.',
        sections: [
          {
            title: 'Top 5 Products by Revenue',
            items: topProducts.map(p => ({ label: p.name, value: formatCurrency(p.value), trend: 'up' }))
          },
          {
            title: 'Top 5 Categories by Revenue',
            items: topCategories.map(c => ({ label: c.name, value: formatCurrency(c.value), trend: 'up' }))
          },
          {
            title: 'Bottom 5 Products (Needs Attention)',
            items: bottomProducts.map(p => ({ label: p.name, value: formatCurrency(p.value), trend: 'down' }))
          }
        ]
      };
    } else if (kpi === 'sales') {
      const topRegions = aggregateSalesByGeneric(filteredData, 'region').slice(0, 5);
      const topProducts = aggregateSalesByGeneric(filteredData, 'product_id').slice(0, 5);

      data = {
        title: 'Total Sales',
        value: `+${totalSales.toLocaleString()}`,
        formula: 'Sum of Sales Quantity for all records in the selected period.',
        sections: [
          {
            title: 'Top 5 Regions by Sales',
            items: topRegions.map(r => ({ label: r.name, value: `${r.value} units`, trend: 'up' }))
          },
          {
            title: 'Top 5 Products by Volume',
            items: topProducts.map(p => ({ label: p.name, value: `${p.value} units`, trend: 'up' }))
          }
        ]
      };
    } else if (kpi === 'customers') {
      const topRegions = aggregateSalesByGeneric(filteredData, 'region').slice(0, 5);

      data = {
        title: 'Unique Customers',
        value: `${newCustomers.toLocaleString()}`,
        formula: 'Count of unique Customer IDs in the selected period.',
        sections: [
          {
            title: 'Top Regions by Customer Activity',
            items: topRegions.map(r => ({ label: r.name, value: `${r.value} sales`, trend: 'up' }))
          }
        ]
      };
    } else if (kpi === 'avg_sale') {
      const topCategories = categories.slice(1).map(c => {
        const catData = filteredData.filter(d => d.product_category === c);
        const rev = catData.reduce((acc, curr) => acc + (curr.revenue || 0), 0);
        return { label: c, value: rev };
      }).sort((a, b) => b.value - a.value).slice(0, 5);

      data = {
        title: 'Avg. Sale Value',
        value: formatCurrency(averageSaleValue),
        formula: 'Total Revenue / Total Number of Transactions.',
        sections: [
          {
            title: 'Revenue by Category',
            items: topCategories.map(c => ({ label: c.label, value: formatCurrency(c.value) }))
          }
        ]
      };
    } else if (kpi === 'transactions') {
      const methodCounts = filteredData.reduce((acc, item) => {
        const method = item.payment_method || 'Unknown';
        acc[method] = (acc[method] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);

      const sortedMethods = Object.entries(methodCounts)
        .map(([k, v]) => ({ label: k, value: `${v}` }))
        .sort((a, b) => parseInt(b.value) - parseInt(a.value));

      data = {
        title: 'Total Transactions',
        value: `${transactionCount.toLocaleString()}`,
        formula: 'Count of total rows/records in the dataset.',
        sections: [
          {
            title: 'Transactions by Payment Method',
            items: sortedMethods
          }
        ]
      };
    } else if (kpi === 'clv') {
      data = {
        title: 'Customer Lifetime Value (CLV)',
        value: formatCurrency(customerInsights.clv),
        formula: 'Total Revenue / Total Unique Customers',
        sections: [
          {
            title: 'Insight',
            items: [{ label: 'Average Revenue per Customer', value: formatCurrency(customerInsights.clv) }]
          }
        ]
      };
    } else if (kpi === 'repeat_rate') {
      data = {
        title: 'Repeat Customer Rate',
        value: `${customerInsights.repeatRate.toFixed(1)}%`,
        formula: '(Customers with > 1 Purchase / Total Customers) * 100',
        sections: [
          {
            title: 'Insight',
            items: [{ label: 'Returning Customers', value: `${customerInsights.repeatRate.toFixed(1)}%` }]
          }
        ]
      };
    } else if (kpi === 'frequency') {
      data = {
        title: 'Order Frequency',
        value: customerInsights.frequency.toFixed(2),
        formula: 'Total Transactions / Total Unique Customers',
        sections: [
          {
            title: 'Insight',
            items: [{ label: 'Avg Orders per Customer', value: customerInsights.frequency.toFixed(2) }]
          }
        ]
      };
    } else if (kpi === 'churn') {
      data = {
        title: 'Churn Rate (30d)',
        value: `${customerInsights.churnRate.toFixed(1)}%`,
        formula: '(Inactive Customers (last 30d) / Total Customers) * 100',
        sections: [
          {
            title: 'Insight',
            items: [{ label: 'Inactive Customers', value: `${customerInsights.churnRate.toFixed(1)}%` }]
          }
        ]
      };
    } else if (kpi === 'cac') {
      data = {
        title: 'Customer Acquisition Cost (CAC)',
        value: formatCurrency(customerInsights.cac),
        formula: 'Marketing Spend / Active Customers (Latest 30d)',
        sections: [
          {
            title: 'Inputs',
            items: [
              { label: 'Marketing Spend', value: formatCurrency(marketingSpend) },
              { label: 'Customers (Latest 30d)', value: `${customerInsights.recentCustomerCount ?? newCustomers}` }
            ]
          }
        ]
      };
    } else if (kpi === 'gross_margin') {
      const totalCost = filteredData.reduce((acc, item) => acc + (item.sales * (item.unit_cost || 0)), 0);
      const margin = totalRevenue > 0 ? ((totalRevenue - totalCost) / totalRevenue) * 100 : 0;
      data = {
        title: 'Gross Profit Margin',
        value: `${margin.toFixed(1)}%`,
        formula: '((Total Revenue - Total Cost) / Total Revenue) * 100',
        sections: [
          {
            title: 'Breakdown',
            items: [
              { label: 'Total Revenue', value: formatCurrency(totalRevenue) },
              { label: 'Total Cost (COGS)', value: formatCurrency(totalCost) }
            ]
          }
        ]
      };
    } else if (kpi === 'cogs') {
      const cogs = filteredData.reduce((acc, item) => acc + (item.sales * (item.unit_cost || 0)), 0);
      data = {
        title: 'Cost of Goods Sold (COGS)',
        value: formatCurrency(cogs),
        formula: 'Sum of (Quantity Sold * Unit Cost)',
        sections: [
          {
            title: 'Insight',
            items: [{ label: 'Total Product Cost', value: formatCurrency(cogs) }]
          }
        ]
      };
    } else if (kpi === 'gross_profit') {
      const cogs = filteredData.reduce((acc, item) => acc + (item.sales * (item.unit_cost || 0)), 0);
      data = {
        title: 'Gross Profit',
        value: formatCurrency(totalRevenue - cogs),
        formula: 'Total Revenue - COGS',
        sections: [
          {
            title: 'Breakdown',
            items: [
              { label: 'Revenue', value: formatCurrency(totalRevenue) },
              { label: 'COGS', value: formatCurrency(cogs) }
            ]
          }
        ]
      };
    } else if (kpi === 'net_profit') {
      const cogs = filteredData.reduce((acc, item) => acc + (item.sales * (item.unit_cost || 0)), 0);
      const grossProfit = totalRevenue - cogs;
      const netProfit = grossProfit - marketingSpend - fixedCosts;
      data = {
        title: 'Net Profit',
        value: formatCurrency(netProfit),
        formula: 'Gross Profit - Marketing Spend - Fixed Costs',
        sections: [
          {
            title: 'Waterfall',
            items: [
              { label: 'Gross Profit', value: formatCurrency(grossProfit) },
              { label: 'Marketing Spend', value: `-${formatCurrency(marketingSpend)}` },
              { label: 'Fixed Costs', value: `-${formatCurrency(fixedCosts)}` }
            ]
          }
        ]
      };
    } else if (kpi === 'break_even') {
      const cogs = filteredData.reduce((acc, item) => acc + (item.sales * (item.unit_cost || 0)), 0);
      const grossMargin = totalRevenue > 0 ? (totalRevenue - cogs) / totalRevenue : 0;
      const totalFixed = marketingSpend + fixedCosts;
      const breakEvenRevenue = grossMargin > 0 ? totalFixed / grossMargin : 0;
      data = {
        title: 'Break-Even Revenue',
        value: formatCurrency(breakEvenRevenue),
        formula: '(Fixed Costs + Marketing Spend) / Gross Margin %',
        sections: [
          {
            title: 'Inputs',
            items: [
              { label: 'Total Fixed Expenses', value: formatCurrency(totalFixed) },
              { label: 'Gross Margin', value: `${(grossMargin * 100).toFixed(1)}%` }
            ]
          }
        ]
      };
    }

    if (data) {
      setSelectedKPI(data);
      setIsKPIDialogOpen(true);
    }
  };

  const handleExportDashboardData = () => {
    if (!filteredData || filteredData.length === 0) return;

    // Use centralized export utility
    import('@/utils/export-utils').then(({ exportToCSV }) => {
      exportToCSV(filteredData, `dashboard_export_${new Date().toISOString().split('T')[0]}`);
    });
  };




  const handleLoadDemoDataset = useCallback(() => {
    const { currentData, history, recordCount } = buildDemoSalesStorage(
      (salesStorage?.history || []) as Array<{ fileName: string; uploadDate: string; size: number; recordCount: number; data: string }>
    );
    setSalesStorage({ currentData, history });
    window.dispatchEvent(new Event('commercecast:data-updated'));
    toast({
      title: 'Demo Dataset Loaded',
      description: `Loaded ${recordCount} records across 4 SKUs for instant testing.`,
    });
  }, [salesStorage?.history, setSalesStorage]);

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight">
            {companyName ? `${companyName} Dashboard` : 'Dashboard'}
          </h1>
          <p className="text-sm text-muted-foreground">
            Monitor revenue, customer health, product margins, and recent transactions.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {dataSourceStatus === 'synced' && (
            <>
              <Button variant="outline" size="sm" onClick={handleExportDashboardData} className="rounded-md">
                <Download className="h-4 w-4" />
                Export CSV
              </Button>
              <Button variant="outline" size="sm" onClick={() => refreshData(true)} className="rounded-md">
                <RefreshCw className="h-4 w-4" />
                Refresh
              </Button>
              <AIInsights dashboardData={filteredData} />
            </>
          )}
        </div>
      </div>

      {!isSalesHydrated ? (
        <DashboardSkeleton />
      ) : dataSourceStatus === 'empty' ? (
        <DatasetEmptyState
          title="No sales data yet"
          description="Upload a sales CSV in Data Sources or load the 60-day demo store dataset to populate your KPIs, charts, and AI insights."
          onLoadDemo={handleLoadDemoDataset}
        />
      ) : (
        <>
      <Card>
        <div className="p-4 flex flex-col md:flex-row items-center gap-4 flex-wrap">
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <Filter className="h-4 w-4 text-muted-foreground" />
            Filters
          </div>
          <div className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4 w-full'>
            <Select value={timeRangeFilter} onValueChange={setTimeRangeFilter}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Filter by time..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Time</SelectItem>
                <SelectItem value="30">Last 30 days</SelectItem>
                <SelectItem value="90">Last 90 days</SelectItem>
                <SelectItem value="365">Last 365 days</SelectItem>
                <SelectItem value="custom">Custom Range</SelectItem>
              </SelectContent>
            </Select>
            {timeRangeFilter === 'custom' && (
              <div className="col-span-1 sm:col-span-2 lg:col-span-3 xl:col-span-2">
                <DateRangePicker
                  date={dateRange}
                  setDate={setDateRangeOverride}
                  presets={datasetBounds.presets}
                  minDate={datasetBounds.minDate}
                  maxDate={datasetBounds.maxDate}
                  className="w-full"
                />
              </div>
            )}
            <Select value={regionFilter} onValueChange={setRegionFilter} disabled={regions.length <= 2}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Filter by region..." />
              </SelectTrigger>
              <SelectContent>
                {regions.map(r => <SelectItem key={r} value={r}>{r === 'all' ? 'All Regions' : r}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={subregionFilter} onValueChange={setSubregionFilter} disabled={subregions.length <= 2}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Filter by sub-region..." />
              </SelectTrigger>
              <SelectContent>
                {subregions.map(r => <SelectItem key={r} value={r}>{r === 'all' ? 'All Sub-regions' : r}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={categoryFilter} onValueChange={setCategoryFilter} disabled={categories.length <= 2}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Filter by category..." />
              </SelectTrigger>
              <SelectContent>
                {categories.map(c => <SelectItem key={c} value={c}>{c === 'all' ? 'All Categories' : c}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={subcategoryFilter} onValueChange={setSubcategoryFilter} disabled={subcategories.length <= 2}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Filter by sub-category..." />
              </SelectTrigger>
              <SelectContent>
                {subcategories.map(c => <SelectItem key={c} value={c}>{c === 'all' ? 'All Sub-categories' : c}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={paymentMethodFilter} onValueChange={setPaymentMethodFilter} disabled={paymentMethods.length <= 2}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Filter by payment..." />
              </SelectTrigger>
              <SelectContent>
                {paymentMethods.map(c => <SelectItem key={c} value={c}>{c === 'all' ? 'All Payment Methods' : c}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>
      </Card>


      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
        <KpiCard
          title="Total Revenue"
          value={formatCurrency(totalRevenue, { compact: true })}
          description={kpiTrends.revenue}
          icon={<Coins className="h-4 w-4 text-muted-foreground" />}
          onClick={() => handleKPIClick('revenue')}
        />
        <KpiCard
          title="Total Sales"
          value={`+${totalSales.toLocaleString()}`}
          description={kpiTrends.sales}
          icon={<ShoppingCart className="h-4 w-4 text-muted-foreground" />}
          onClick={() => handleKPIClick('sales')}
        />
        <KpiCard
          title="Unique Customers"
          value={newCustomers.toLocaleString()}
          description={kpiTrends.customers}
          icon={<Users className="h-4 w-4 text-muted-foreground" />}
          onClick={() => handleKPIClick('customers')}
        />
        <KpiCard
          title="Avg. Sale Value"
          value={formatCurrency(averageSaleValue)}
          description="Average value per transaction"
          icon={<TrendingUp className="h-4 w-4 text-muted-foreground" />}
          onClick={() => handleKPIClick('avg_sale')}
        />
        <KpiCard
          title="Total Transactions"
          value={`${transactionCount.toLocaleString()}`}
          description="Total number of sales transactions"
          icon={<Activity className="h-4 w-4 text-muted-foreground" />}
          onClick={() => handleKPIClick('transactions')}
        />
      </div>



      {/* Customer Insights Section */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
        <Card className="col-span-full">
          <CardHeader>
            <CardTitle>Customer Insights</CardTitle>
            <CardDescription>Deep dive into customer behavior and value.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-5">
              <div className="flex flex-col space-y-1 cursor-pointer hover:bg-muted/50 p-2 rounded-md transition-colors" onClick={() => handleKPIClick('clv')}>
                <span className="text-sm font-medium text-muted-foreground">Lifetime Value (CLV)</span>
                <span className="text-2xl font-bold">{formatCurrency(customerInsights.clv)}</span>
                <span className="text-xs text-muted-foreground">Avg revenue per customer</span>
              </div>
              <div className="flex flex-col space-y-1 cursor-pointer hover:bg-muted/50 p-2 rounded-md transition-colors" onClick={() => handleKPIClick('repeat_rate')}>
                <span className="text-sm font-medium text-muted-foreground">Repeat Rate</span>
                <span className="text-2xl font-bold">{customerInsights.repeatRate.toFixed(1)}%</span>
                <span className="text-xs text-muted-foreground">Returning customers</span>
              </div>
              <div className="flex flex-col space-y-1 cursor-pointer hover:bg-muted/50 p-2 rounded-md transition-colors" onClick={() => handleKPIClick('frequency')}>
                <span className="text-sm font-medium text-muted-foreground">Order Frequency</span>
                <span className="text-2xl font-bold">{customerInsights.frequency.toFixed(1)}</span>
                <span className="text-xs text-muted-foreground">Orders per customer</span>
              </div>
              <div className="flex flex-col space-y-1 cursor-pointer hover:bg-muted/50 p-2 rounded-md transition-colors" onClick={() => handleKPIClick('churn')}>
                <span className="text-sm font-medium text-muted-foreground">Churn Rate (30d)</span>
                <span className="text-2xl font-bold">{customerInsights.churnRate.toFixed(1)}%</span>
                <span className="text-xs text-muted-foreground">Inactive in last 30 days</span>
              </div>
              <div className="flex flex-col space-y-2 cursor-pointer hover:bg-muted/50 p-2 rounded-md transition-colors" onClick={() => handleKPIClick('cac')}>
                <span className="text-sm font-medium text-muted-foreground">Acquisition Cost (CAC)</span>
                <span className="text-2xl font-bold">{formatCurrency(customerInsights.cac)}</span>
                <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                      {symbol}
                    </span>
                    <Input
                      type="number"
                      min="0"
                      placeholder="0"
                      className="h-8 w-28 pl-6 text-xs rounded-md"
                      value={marketingSpend || ''}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                        const val = Math.max(0, parseFloat(e.target.value) || 0);
                        setCostInputs((prev) => ({
                          marketingSpend: val,
                          fixedCosts: prev?.fixedCosts || 0,
                        }));
                      }}
                    />
                  </div>
                  <span className="text-xs text-muted-foreground">Mktg Spend</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Product Performance Section */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
        <Card className="col-span-2 cursor-pointer hover:bg-muted/50 transition-colors" onClick={() => handleKPIClick('gross_margin')}>
          <CardHeader>
            <CardTitle>Product Performance</CardTitle>
            <CardDescription>Profitability and inventory efficiency.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="space-y-1">
                  <p className="text-sm font-medium text-muted-foreground">Gross Profit Margin</p>
                  <p className="text-2xl font-bold">
                    {(() => {
                      const totalCost = filteredData.reduce((acc, item) => acc + (item.sales * (item.unit_cost || 0)), 0);
                      const margin = totalRevenue > 0 ? ((totalRevenue - totalCost) / totalRevenue) * 100 : 0;
                      return `${margin.toFixed(1)}%`;
                    })()}
                  </p>
                </div>
                <div className="rounded-md border border-emerald-500/20 bg-emerald-500/10 p-2">
                  <TrendingUp className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                </div>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">Calculated as (Revenue - Cost) / Revenue</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="col-span-5">
          <CardHeader>
            <CardTitle>Slow Moving Inventory</CardTitle>
            <CardDescription>Items with high stock but NO sales in the selected period.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {(() => {
                // 1. Get latest stock for all products by most recent date
                const productStock = new Map<string, { stock: number; date: string }>();
                allData.forEach(item => {
                  if (item.stock_level !== undefined) {
                    const prev = productStock.get(item.product_id);
                    if (!prev || item.date >= prev.date) {
                      productStock.set(item.product_id, { stock: item.stock_level, date: item.date });
                    }
                  }
                });

                // 2. Get sales in current period
                const productSales = new Set<string>();
                filteredData.forEach(item => {
                  if ((item.sales || 0) > 0) productSales.add(item.product_id);
                });

                // 3. Find slow moving (Stock > 0 AND Not in Sales)
                const slowMoving: { id: string, stock: number }[] = [];
                productStock.forEach(({ stock }, id) => {
                  if (stock > 0 && !productSales.has(id)) {
                    slowMoving.push({ id, stock });
                  }
                });

                const topSlow = slowMoving.sort((a, b) => b.stock - a.stock).slice(0, 5);

                if (topSlow.length === 0) {
                  return <p className="text-sm text-muted-foreground">No slow-moving items found in this period.</p>;
                }

                return (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
                    {topSlow.map(item => (
                      <div key={item.id} className="flex flex-col p-3 border rounded-lg bg-muted/50">
                        <span className="font-medium text-sm truncate" title={item.id}>{item.id}</span>
                        <div className="flex justify-between items-end mt-2">
                          <span className="text-xs text-muted-foreground">Stock</span>
                          <span className="font-bold text-amber-600">{item.stock}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Financial Health Section */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card className="cursor-pointer hover:bg-muted/50 transition-colors" onClick={() => handleKPIClick('cogs')}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">COGS</CardTitle>
            <span className="text-sm font-semibold text-muted-foreground">{symbol}</span>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {(() => {
                const cogs = filteredData.reduce((acc, item) => acc + (item.sales * (item.unit_cost || 0)), 0);
                return formatCurrency(cogs);
              })()}
            </div>
            <p className="text-xs text-muted-foreground">Cost of Goods Sold</p>
          </CardContent>
        </Card>
        <Card className="cursor-pointer hover:bg-muted/50 transition-colors" onClick={() => handleKPIClick('gross_profit')}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Gross Profit</CardTitle>
            <TrendingUp className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {(() => {
                const cogs = filteredData.reduce((acc, item) => acc + (item.sales * (item.unit_cost || 0)), 0);
                return formatCurrency(totalRevenue - cogs);
              })()}
            </div>
            <p className="text-xs text-muted-foreground">Revenue - COGS</p>
          </CardContent>
        </Card>
        <Card className="cursor-pointer hover:bg-muted/50 transition-colors" onClick={() => handleKPIClick('net_profit')}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Net Profit</CardTitle>
            <Activity className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {(() => {
                const cogs = filteredData.reduce((acc, item) => acc + (item.sales * (item.unit_cost || 0)), 0);
                const grossProfit = totalRevenue - cogs;
                const netProfit = grossProfit - marketingSpend - fixedCosts;
                return formatCurrency(netProfit);
              })()}
            </div>
            <div className="flex items-center gap-2 mt-1.5" onClick={(e) => e.stopPropagation()}>
              <div className="relative">
                <span className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                  {symbol}
                </span>
                <Input
                  type="number"
                  min="0"
                  placeholder="0"
                  className="h-8 w-28 pl-6 text-xs rounded-md"
                  value={fixedCosts || ''}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                    const val = Math.max(0, parseFloat(e.target.value) || 0);
                    setCostInputs((prev) => ({
                      marketingSpend: prev?.marketingSpend || 0,
                      fixedCosts: val,
                    }));
                  }}
                />
              </div>
              <span className="text-xs text-muted-foreground">Fixed Costs</span>
            </div>
          </CardContent>
        </Card>
        <Card className="cursor-pointer hover:bg-muted/50 transition-colors" onClick={() => handleKPIClick('break_even')}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Break-Even</CardTitle>
            <Scale className="h-4 w-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-sm font-medium">
              {(() => {
                const cogs = filteredData.reduce((acc, item) => acc + (item.sales * (item.unit_cost || 0)), 0);
                const grossMargin = totalRevenue > 0 ? (totalRevenue - cogs) / totalRevenue : 0;
                const totalFixed = marketingSpend + fixedCosts;

                if (grossMargin <= 0) return "Negative Margin";
                if (totalFixed <= 0) return "No Fixed Costs";

                const breakEvenRevenue = totalFixed / grossMargin;
                return `Need ${formatCurrency(breakEvenRevenue)} Rev`;
              })()}
            </div>
            <p className="text-xs text-muted-foreground">To cover all costs</p>
          </CardContent>
        </Card>
      </div>

      <KPIDetailsDialog
        isOpen={isKPIDialogOpen}
        onClose={() => setIsKPIDialogOpen(false)}
        data={selectedKPI}
      />
      <div className="grid gap-4 lg:grid-cols-7">
        <div className="lg:col-span-4">
          <SalesOverTime
            title="Sales & Revenue Over Time"
            description="Aggregated from your data"
            icon={<Activity className="h-4 w-4 text-muted-foreground" />}
            data={salesOverTimeData}
          />
        </div>
        <div className="lg:col-span-3">
          {salesByRegionData.length > 0 ? (
            <SalesByRegion
              title="Sales by Region"
              description="Sales distribution by region for the selected period."
              icon={<PieChart className="h-4 w-4 text-muted-foreground" />}
              data={salesByRegionData}
            />
          ) : (
            <Card>
              <CardHeader>
                <CardTitle>Sales by Region</CardTitle>
                <CardDescription>No regional data available to display.</CardDescription>
              </CardHeader>
              <CardContent className="flex items-center justify-center h-[250px]">
                <p className="text-muted-foreground">No data</p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {salesBySubRegionData.length > 0 ? (
          <SalesByRegion
            title="Sales by Sub-Region"
            description="Distribution of sales by sub-region."
            icon={<MapPin className="h-4 w-4 text-muted-foreground" />}
            data={salesBySubRegionData}
          />
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>Sales by Sub-Region</CardTitle>
            </CardHeader>
            <CardContent className='flex items-center justify-center min-h-[200px]'>
              <p className="text-muted-foreground">No sub-region data to display.</p>
            </CardContent>
          </Card>
        )}
        {paymentMethodData.length > 0 ? (
          <SalesByRegion
            title="Sales by Payment Method"
            description="Distribution of sales by payment method."
            icon={<CreditCard className="h-4 w-4 text-muted-foreground" />}
            data={paymentMethodData}
          />
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>Payment Methods</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground">No payment method data to display.</p>
            </CardContent>
          </Card>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {salesByGenderData.length > 0 ? (
          <SalesByRegion
            title="Sales by Gender"
            description="Distribution of sales by customer gender."
            icon={<Users className="h-4 w-4 text-muted-foreground" />}
            data={salesByGenderData}
          />
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>Sales by Gender</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground">No gender data available.</p>
            </CardContent>
          </Card>
        )}

        {salesByAgeGroupData.length > 0 ? (
          <SalesByAge
            title="Sales by Age Group"
            description="Distribution of sales across age groups."
            icon={<Users className="h-4 w-4 text-muted-foreground" />}
            data={salesByAgeGroupData}
          />
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>Sales by Age Group</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground">No age data available.</p>
            </CardContent>
          </Card>
        )}
      </div>

      <div className="grid gap-6">
        {recentSales && recentSales.length > 0 ? (
          <RecentSales
            title="Recent Sales"
            description={`Your last ${recentSales.length} transactions.`}
            data={recentSales}
          />
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>Recent Sales</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground">No recent sales data to display.</p>
            </CardContent>
          </Card>
        )}
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Dashboard Calculations</CardTitle>
          <CardDescription>How your dashboard metrics are calculated from the uploaded data.</CardDescription>
        </CardHeader>
        <CardContent>
          <Accordion type="single" collapsible className="w-full">
            <AccordionItem value="item-1">
              <AccordionTrigger>Main KPIs</AccordionTrigger>
              <AccordionContent>
                <ul className='list-disc space-y-2 pl-4 text-muted-foreground'>
                  <li><strong>Total Revenue:</strong> The sum of all values in the `revenue` column. If not present, it&apos;s calculated by multiplying `sales`/`quantity` by `unit_price`.</li>
                  <li><strong>Total Sales:</strong> The sum of all values in the `sales` or `quantity` column.</li>
                  <li><strong>Unique Customers:</strong> A count of unique `customer_id` values found in your data.</li>
                  <li><strong>Avg. Sale Value:</strong> Calculated as `Total Revenue` divided by the total number of sales records (transactions).</li>
                  <li><strong>Total Transactions:</strong> The total count of rows or sales records in your data.</li>
                </ul>
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="item-2">
              <AccordionTrigger>Customer Insights</AccordionTrigger>
              <AccordionContent>
                <ul className='list-disc space-y-2 pl-4 text-muted-foreground'>
                  <li><strong>Lifetime Value (CLV):</strong> Total Revenue divided by the total number of unique customers. Represents the average revenue generated per customer.</li>
                  <li><strong>Repeat Rate:</strong> The percentage of customers who have made more than one purchase. Calculated as (Customers with &gt; 1 transaction / Total Customers) * 100.</li>
                  <li><strong>Order Frequency:</strong> The average number of orders per customer. Calculated as Total Transactions / Total Customers.</li>
                  <li><strong>Churn Rate (30d):</strong> The percentage of customers who haven&apos;t made a purchase in the last 30 days.</li>
                  <li><strong>Acquisition Cost (CAC):</strong> Marketing Spend (input by you) divided by the number of Unique Customers.</li>
                </ul>
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="item-3">
              <AccordionTrigger>Product Performance</AccordionTrigger>
              <AccordionContent>
                <ul className='list-disc space-y-2 pl-4 text-muted-foreground'>
                  <li><strong>Gross Profit Margin:</strong> The percentage of revenue that exceeds the Cost of Goods Sold (COGS). Calculated as ((Revenue - COGS) / Revenue) * 100.</li>
                  <li><strong>Slow Moving Inventory:</strong> Identifies products that have stock remaining (`stock_level` &gt; 0) but have recorded NO sales in the selected time period.</li>
                </ul>
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="item-4">
              <AccordionTrigger>Financial Health</AccordionTrigger>
              <AccordionContent>
                <ul className='list-disc space-y-2 pl-4 text-muted-foreground'>
                  <li><strong>COGS (Cost of Goods Sold):</strong> The total direct costs of producing the goods sold. Calculated as Sum of (Sales Quantity * Unit Cost).</li>
                  <li><strong>Gross Profit:</strong> Total Revenue minus COGS. Represents the profit made before deducting overheads.</li>
                  <li><strong>Net Profit:</strong> Gross Profit minus Marketing Spend and Fixed Costs (input by you). The actual profit after all expenses.</li>
                  <li><strong>Break-Even Point:</strong> The amount of revenue needed to cover all fixed costs (Marketing + Fixed Costs). Calculated as Total Fixed Costs / Gross Margin %.</li>
                </ul>
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="item-5">
              <AccordionTrigger>Charts and Graphs</AccordionTrigger>
              <AccordionContent>
                <ul className='list-disc space-y-2 pl-4 text-muted-foreground'>
                  <li><strong>Sales & Revenue Over Time:</strong> Data is grouped by month. `Sales` is the sum of units sold per month, and `Revenue` is the sum of revenue per month.</li>
                  <li><strong>Sales by Region / Sub-Region:</strong> Sales are grouped by the `region` or `sub_region` column and summed up to show distribution.</li>
                  <li><strong>Sales by Gender:</strong> Shows the distribution of total sales volume across different customer genders (`customer_gender`).</li>
                  <li><strong>Sales by Age Group:</strong> Aggregates sales into age brackets (18-25, 26-35, 36-45, 46-55, 55+) based on `customer_age`.</li>
                  <li><strong>Sales by Payment Method:</strong> Sales are grouped by the `payment_method` column and summed up to show distribution.</li>
                  <li><strong>Recent Sales:</strong> A list of the latest transactions, showing customer details, amount, and other metadata. You can view up to the top 500 recent sales.</li>
                </ul>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </CardContent>
      </Card>
        </>
      )}
    </div >
  );
}
