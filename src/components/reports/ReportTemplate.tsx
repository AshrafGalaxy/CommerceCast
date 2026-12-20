import React from 'react';
import { ReportData, ReportConfig } from '@/utils/report-engine';
import { format } from 'date-fns';
import { XAxis, YAxis, CartesianGrid, ResponsiveContainer, LineChart, Line } from 'recharts';
import { useCurrency } from '@/contexts/currency-context';

interface ReportTemplateProps {
    data: ReportData;
    config: ReportConfig;
}

const parseYmdLocal = (ymd: string): Date => {
    const parts = ymd.split('-').map(Number);
    if (parts.length === 3 && parts[0] && parts[1] && parts[2]) {
        return new Date(parts[0], parts[1] - 1, parts[2]);
    }
    return new Date(ymd);
};

export const ReportTemplate = React.forwardRef<HTMLDivElement, ReportTemplateProps>(({ data, config }, ref) => {
    const { title, companyName, dateRange } = config;
    const { formatCurrency, symbol } = useCurrency();

    return (
        <div ref={ref} className="bg-white p-8 mx-auto text-slate-900 shadow-sm" style={{ width: '210mm', minHeight: '297mm' }}>
            {/* Header */}
            <div className="border-b pb-4 mb-6 flex justify-between items-end">
                <div>
                    {companyName && (
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-blue-600 mb-0.5">
                            {companyName}
                        </p>
                    )}
                    <h1 className="text-2xl font-bold text-slate-900 uppercase tracking-tight">{title}</h1>
                    <p className="text-slate-500 text-xs mt-1">
                        Period: {format(dateRange.from, 'MMM dd, yyyy')} - {format(dateRange.to, 'MMM dd, yyyy')}
                    </p>
                </div>
                <div className="text-right">
                    <p className="text-slate-400 text-[10px]">Generated on {format(new Date(), 'MMM dd, yyyy HH:mm')}</p>
                    <p className="text-slate-400 text-[10px]">CommerceCast Analytics</p>
                </div>
            </div>

            <div className="space-y-6">
                {/* Executive Summary */}
                {config.sections.executive_summary && data.summary && (
                    <div className="mb-6">
                        <h2 className="text-sm font-bold mb-2 text-slate-800 uppercase border-b border-slate-200 pb-1">Executive Summary</h2>
                        <p className="text-xs text-slate-700 leading-relaxed text-justify">
                            {data.summary}
                        </p>
                    </div>
                )}

                {/* Sales Performance */}
                {config.sections.sales && data.sales && (
                    <div className="mb-6 break-inside-avoid">
                        <h2 className="text-sm font-bold mb-3 text-slate-800 uppercase border-b border-slate-200 pb-1">Sales Performance</h2>
                        <div className="grid grid-cols-4 gap-4 mb-4">
                            <div className="bg-slate-50 p-3 rounded border border-slate-100">
                                <p className="text-[10px] text-slate-500 uppercase">Total Revenue</p>
                                <p className="text-lg font-bold text-slate-900 tabular-nums">
                                    {formatCurrency(data.sales.totalRevenue, { maximumFractionDigits: 0 })}
                                </p>
                            </div>
                            <div className="bg-slate-50 p-3 rounded border border-slate-100">
                                <p className="text-[10px] text-slate-500 uppercase">Units Sold</p>
                                <p className="text-lg font-bold text-slate-900 tabular-nums">{data.sales.totalUnits.toLocaleString()}</p>
                            </div>
                            <div className="bg-slate-50 p-3 rounded border border-slate-100">
                                <p className="text-[10px] text-slate-500 uppercase">Transactions</p>
                                <p className="text-lg font-bold text-slate-900 tabular-nums">{data.sales.transactions.toLocaleString()}</p>
                            </div>
                            <div className="bg-slate-50 p-3 rounded border border-slate-100">
                                <p className="text-[10px] text-slate-500 uppercase">Avg Order Value</p>
                                <p className="text-lg font-bold text-slate-900 tabular-nums">
                                    {formatCurrency(data.sales.avgOrderValue, { maximumFractionDigits: 0 })}
                                </p>
                            </div>
                        </div>

                        <div className="grid grid-cols-3 gap-6">
                            {/* Top Products Table */}
                            <div className="col-span-1">
                                <h3 className="text-xs font-semibold mb-2 text-slate-700">Top Products</h3>
                                <table className="w-full text-[10px] text-left">
                                    <thead className="bg-slate-100 text-slate-600 border-b border-slate-200">
                                        <tr>
                                            <th className="p-1 font-medium">Product</th>
                                            <th className="p-1 text-right font-medium">Rev</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {data.sales.topProducts.map((p, i) => (
                                            <tr key={i} className="border-b border-slate-50 last:border-0">
                                                <td className="p-1 truncate max-w-[80px]">{p.name}</td>
                                                <td className="p-1 text-right font-medium">
                                                    {formatCurrency(p.revenue, { maximumFractionDigits: 0 })}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            {/* Sales Trend Chart */}
                            <div className="col-span-2 h-40 border rounded p-2">
                                <ResponsiveContainer width="100%" height="100%">
                                    <LineChart data={data.sales.revenueTrend}>
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                                        <XAxis dataKey="date" tickFormatter={(d) => format(parseYmdLocal(String(d)), 'dd MMM')} fontSize={8} tickLine={false} axisLine={false} />
                                        <YAxis tickFormatter={(val) => `${symbol}${(val / 1000).toFixed(0)}k`} fontSize={8} tickLine={false} axisLine={false} />
                                        <Line type="monotone" dataKey="value" stroke="#2563eb" strokeWidth={1.5} dot={false} />
                                    </LineChart>
                                </ResponsiveContainer>
                            </div>
                        </div>
                    </div>
                )}

                {/* Inventory Health */}
                {config.sections.inventory && data.inventory && (
                    <div className="mb-6 break-inside-avoid">
                        <h2 className="text-sm font-bold mb-3 text-slate-800 uppercase border-b border-slate-200 pb-1">Inventory Health</h2>
                        <div className="grid grid-cols-4 gap-4 mb-4">
                            <div className="bg-slate-50 p-3 rounded border border-slate-100">
                                <p className="text-[10px] text-slate-500 uppercase">Stock Value</p>
                                <p className="text-lg font-bold text-slate-900 tabular-nums">
                                    {formatCurrency(data.inventory.totalStockValue, { compact: true })}
                                </p>
                            </div>
                            <div className="bg-slate-50 p-3 rounded border border-slate-100">
                                <p className="text-[10px] text-slate-500 uppercase">Total SKUs</p>
                                <p className="text-lg font-bold text-slate-900 tabular-nums">{data.inventory.totalSkus}</p>
                            </div>
                            <div className="bg-slate-50 p-3 rounded border border-slate-100">
                                <p className="text-[10px] text-slate-500 uppercase">Low Stock</p>
                                <p className="text-lg font-bold text-amber-600 tabular-nums">{data.inventory.lowStockCount}</p>
                            </div>
                            <div className="bg-slate-50 p-3 rounded border border-slate-100">
                                <p className="text-[10px] text-slate-500 uppercase">Out of Stock</p>
                                <p className="text-lg font-bold text-red-600 tabular-nums">{data.inventory.outOfStockCount}</p>
                            </div>
                        </div>

                        {data.inventory.topLowStock.length > 0 && (
                            <div>
                                <h3 className="text-xs font-semibold mb-2 text-slate-700">Critical Items</h3>
                                <table className="w-full text-[10px] text-left">
                                    <thead className="bg-slate-100 text-slate-600 border-b border-slate-200">
                                        <tr>
                                            <th className="p-1 font-medium">Product</th>
                                            <th className="p-1 text-right font-medium">Stock</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {data.inventory.topLowStock.map((p, i) => (
                                            <tr key={i} className="border-b border-slate-50 last:border-0">
                                                <td className="p-1 text-red-600 font-medium truncate max-w-[200px]">{p.name}</td>
                                                <td className="p-1 text-right font-bold text-red-600">{p.stock}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                )}

                {/* Comparison */}
                {config.sections.comparison && data.comparison && (
                    <div className="mb-6 break-inside-avoid">
                        <h2 className="text-sm font-bold mb-3 text-slate-800 uppercase border-b border-slate-200 pb-1">Comparison Insights</h2>
                        <div className="bg-slate-50 p-4 rounded border border-slate-100 flex justify-between items-center">
                            <div>
                                <p className="text-[10px] text-slate-500 uppercase">Revenue Change (vs Period B)</p>
                                <div className="flex items-baseline gap-2">
                                    {data.comparison.hasPriorData ? (
                                        <span className={`text-2xl font-bold ${data.comparison.revenueChange >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                                            {data.comparison.revenueChange > 0 ? '+' : ''}{data.comparison.revenueChange.toFixed(1)}%
                                        </span>
                                    ) : (
                                        <span className="text-sm font-semibold text-slate-500">
                                            No prior-period data available
                                        </span>
                                    )}
                                    <span className="text-slate-400 text-[10px]">
                                        ({data.comparison.periodB})
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* Forecast */}
                {config.sections.forecast && data.forecast && (
                    <div className="mb-6 break-inside-avoid">
                        <h2 className="text-sm font-bold mb-3 text-slate-800 uppercase border-b border-slate-200 pb-1">Forecast Outlook</h2>
                        <div className="bg-indigo-50 p-4 rounded border border-indigo-100">
                            <div className="flex justify-between items-center gap-4">
                                <div>
                                    <p className="text-[10px] text-indigo-500 uppercase">
                                        Projected Revenue (Next {data.forecast.horizonDays}d)
                                    </p>
                                    <div className="flex items-end gap-2">
                                        <p className="text-2xl font-bold text-indigo-700 tabular-nums">
                                            {formatCurrency(data.forecast.predictedRevenue, { maximumFractionDigits: 0 })}
                                        </p>
                                        {data.forecast.growthRate !== undefined && (
                                            <p className={`text-[10px] mb-1 font-medium ${data.forecast.growthRate >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                                                {data.forecast.growthRate > 0 ? '▲' : '▼'} {Math.abs(data.forecast.growthRate).toFixed(1)}%
                                            </p>
                                        )}
                                    </div>
                                </div>
                                <div className="text-right">
                                    <p className="text-[10px] text-indigo-500 uppercase">Projected Demand</p>
                                    <p className="text-lg font-bold text-indigo-700 tabular-nums">
                                        {data.forecast.predictedUnits.toLocaleString()} units
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* Footer */}
            {config.detailLevel === 'detailed' && config.sections.sales && data.sales && (
                <div className="mt-8 pt-6 border-t-2 border-dashed border-slate-200 space-y-6 break-before-page">
                    <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                        <h2 className="text-sm font-bold text-slate-800 uppercase">Detailed Appendix · Channels, Customers &amp; Ledger</h2>
                        <span className="text-[10px] text-slate-400">Page 2+ · Detailed Report</span>
                    </div>

                    {data.sales.customerMetrics && (
                        <div className="grid grid-cols-4 gap-4">
                            <div className="bg-slate-50 p-3 rounded border border-slate-100">
                                <p className="text-[10px] text-slate-500 uppercase">Unique Customers</p>
                                <p className="text-lg font-bold text-slate-900 tabular-nums">
                                    {data.sales.customerMetrics.uniqueCustomers.toLocaleString()}
                                </p>
                            </div>
                            <div className="bg-slate-50 p-3 rounded border border-slate-100">
                                <p className="text-[10px] text-slate-500 uppercase">Repeat Customers</p>
                                <p className="text-lg font-bold text-slate-900 tabular-nums">
                                    {data.sales.customerMetrics.repeatCustomers.toLocaleString()}
                                </p>
                            </div>
                            <div className="bg-slate-50 p-3 rounded border border-slate-100">
                                <p className="text-[10px] text-slate-500 uppercase">Repeat Rate</p>
                                <p className="text-lg font-bold text-emerald-600 tabular-nums">
                                    {data.sales.customerMetrics.repeatRatePct.toFixed(1)}%
                                </p>
                            </div>
                            <div className="bg-slate-50 p-3 rounded border border-slate-100">
                                <p className="text-[10px] text-slate-500 uppercase">Avg Customer Spend</p>
                                <p className="text-lg font-bold text-slate-900 tabular-nums">
                                    {formatCurrency(data.sales.customerMetrics.avgSpendPerCustomer, { maximumFractionDigits: 0 })}
                                </p>
                            </div>
                        </div>
                    )}

                    <div className="grid grid-cols-2 gap-6">
                        {data.sales.categoryBreakdown && data.sales.categoryBreakdown.length > 0 && (
                            <div>
                                <h3 className="text-xs font-semibold mb-2 text-slate-700">Revenue by Category</h3>
                                <table className="w-full text-[10px] text-left">
                                    <thead className="bg-slate-100 text-slate-600 border-b border-slate-200">
                                        <tr>
                                            <th className="p-1.5 font-medium">Category</th>
                                            <th className="p-1.5 text-right font-medium">Units</th>
                                            <th className="p-1.5 text-right font-medium">Revenue</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {data.sales.categoryBreakdown.map((c, i) => (
                                            <tr key={i} className="border-b border-slate-100 last:border-0">
                                                <td className="p-1.5 font-medium">{c.name}</td>
                                                <td className="p-1.5 text-right tabular-nums">{c.units.toLocaleString()}</td>
                                                <td className="p-1.5 text-right font-medium tabular-nums">
                                                    {formatCurrency(c.revenue, { maximumFractionDigits: 0 })}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}

                        {data.sales.regionBreakdown && data.sales.regionBreakdown.length > 0 && (
                            <div>
                                <h3 className="text-xs font-semibold mb-2 text-slate-700">Revenue by Region</h3>
                                <table className="w-full text-[10px] text-left">
                                    <thead className="bg-slate-100 text-slate-600 border-b border-slate-200">
                                        <tr>
                                            <th className="p-1.5 font-medium">Region</th>
                                            <th className="p-1.5 text-right font-medium">Units</th>
                                            <th className="p-1.5 text-right font-medium">Revenue</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {data.sales.regionBreakdown.map((r, i) => (
                                            <tr key={i} className="border-b border-slate-100 last:border-0">
                                                <td className="p-1.5 font-medium">{r.name}</td>
                                                <td className="p-1.5 text-right tabular-nums">{r.units.toLocaleString()}</td>
                                                <td className="p-1.5 text-right font-medium tabular-nums">
                                                    {formatCurrency(r.revenue, { maximumFractionDigits: 0 })}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>

                    {data.sales.paymentBreakdown && data.sales.paymentBreakdown.length > 0 && (
                        <div>
                            <h3 className="text-xs font-semibold mb-2 text-slate-700">Payment Method Mix</h3>
                            <table className="w-full text-[10px] text-left">
                                <thead className="bg-slate-100 text-slate-600 border-b border-slate-200">
                                    <tr>
                                        <th className="p-1.5 font-medium">Payment Method</th>
                                        <th className="p-1.5 text-right font-medium">Orders</th>
                                        <th className="p-1.5 text-right font-medium">Share</th>
                                        <th className="p-1.5 text-right font-medium">Revenue</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {data.sales.paymentBreakdown.map((pm, idx) => (
                                        <tr key={idx} className="border-b border-slate-50 last:border-0">
                                            <td className="p-1.5 font-medium">{pm.name}</td>
                                            <td className="p-1.5 text-right tabular-nums">{pm.orders.toLocaleString()}</td>
                                            <td className="p-1.5 text-right tabular-nums">
                                                {data.sales!.totalRevenue > 0 ? ((pm.revenue / data.sales!.totalRevenue) * 100).toFixed(1) : '0.0'}%
                                            </td>
                                            <td className="p-1.5 text-right font-medium tabular-nums">
                                                {formatCurrency(pm.revenue, { maximumFractionDigits: 0 })}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}

                    {data.sales.revenueTrend.length > 0 && (
                        <div>
                            <h3 className="text-xs font-semibold mb-2 text-slate-700">
                                Daily Revenue Ledger (Latest {Math.min(20, data.sales.revenueTrend.length)} Days)
                            </h3>
                            <table className="w-full text-[10px] text-left">
                                <thead className="bg-slate-100 text-slate-600 border-b border-slate-200">
                                    <tr>
                                        <th className="p-1.5 font-medium">Date</th>
                                        <th className="p-1.5 text-right font-medium">Daily Revenue</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {data.sales.revenueTrend.slice(-20).reverse().map((row, idx) => (
                                        <tr key={idx} className="border-b border-slate-50 last:border-0">
                                            <td className="p-1.5 font-mono text-slate-600">{row.date}</td>
                                            <td className="p-1.5 text-right font-medium tabular-nums">
                                                {formatCurrency(row.value, { maximumFractionDigits: 0 })}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            )}

            <div className="mt-8 pt-4 border-t border-slate-100 text-center text-slate-400 text-[8px]">
                <p>CommerceCast Analytics • {config.detailLevel === 'detailed' ? 'Detailed Multi-Page Report' : 'Executive Summary Report'}</p>
            </div>
        </div>
    );
});

ReportTemplate.displayName = 'ReportTemplate';
