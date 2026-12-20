'use client';

import { useMemo, useState } from 'react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { useCurrency } from '@/contexts/currency-context';
import { getDefaultAvatarUrl } from '@/lib/avatars';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Search } from 'lucide-react';

type Sale = {
  name: string;
  amount: string;
  avatar: string;
  gender?: string;
  age?: number;
  category?: string;
  region?: string;
  date?: string;
  product?: string;
  payment_method?: string;
};

type RecentSalesProps = {
  title: string;
  description: string;
  data: Sale[];
};

export function RecentSales({ title, description, data }: RecentSalesProps) {
  const { formatCurrency } = useCurrency();
  const limit = 5;
  const [viewAllLimit, setViewAllLimit] = useState(50);
  const [isViewAllOpen, setIsViewAllOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const displayedData = data.slice(0, limit);

  const filteredModalData = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const base = q
      ? data.filter((sale) =>
          [sale.name, sale.category, sale.region, sale.product, sale.payment_method, sale.date]
            .filter(Boolean)
            .some((val) => String(val).toLowerCase().includes(q))
        )
      : data;
    return base.slice(0, viewAllLimit);
  }, [data, searchQuery, viewAllLimit]);

  const resolveAvatar = (name: string, seed: string) => {
    if (seed && (seed.startsWith('http') || seed.startsWith('/')) && !seed.includes('picsum.photos')) {
      return seed;
    }
    return getDefaultAvatarUrl(name);
  };

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .filter(Boolean)
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2) || 'U';
  };

  const formatAmount = (raw: string) => {
    const trimmed = raw.trim();
    if (/^[+-]?[₹$€£¥]/.test(trimmed)) return trimmed;
    const numeric = parseFloat(trimmed.replace(/[^0-9.-]+/g, ''));
    return Number.isFinite(numeric) ? formatCurrency(numeric) : trimmed;
  };

  return (
    <Card className="col-span-1 rounded-lg">
      <CardHeader className="pb-3">
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        {displayedData.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            No recent transactions match the active filters.
          </p>
        ) : (
          <div className="space-y-2">
            {displayedData.map((sale, index) => {
              const metaParts = [
                sale.category && sale.category !== 'N/A' ? sale.category : null,
                sale.region && sale.region !== 'N/A' ? sale.region : null,
                sale.date && sale.date !== 'N/A' ? sale.date : null,
              ].filter(Boolean);

              return (
                <div
                  key={`${sale.name}-${sale.date ?? index}-${index}`}
                  className="flex items-center gap-3 rounded-md px-2 py-2 transition-colors hover:bg-muted/40"
                >
                  <Avatar className="h-9 w-9 shrink-0 border border-border/60">
                    <AvatarImage src={resolveAvatar(sale.name, sale.avatar)} alt={sale.name} />
                    <AvatarFallback>{getInitials(sale.name)}</AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-medium leading-none">{sale.name}</p>
                      {sale.payment_method && sale.payment_method !== 'N/A' && (
                        <Badge variant="secondary" className="rounded-full px-1.5 py-0 text-[10px] font-normal">
                          {sale.payment_method}
                        </Badge>
                      )}
                    </div>
                    {metaParts.length > 0 && (
                      <p className="truncate text-xs text-muted-foreground">
                        {metaParts.join(' · ')}
                      </p>
                    )}
                  </div>
                  <div className="ml-auto shrink-0 text-sm font-semibold tabular-nums">
                    {formatAmount(sale.amount)}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="mt-4">
          <Dialog
            open={isViewAllOpen}
            onOpenChange={(open) => {
              setIsViewAllOpen(open);
              if (!open) setSearchQuery('');
            }}
          >
            <DialogTrigger asChild>
              <Button variant="secondary" size="sm" className="w-full rounded-md" disabled={data.length === 0}>
                View All ({data.length.toLocaleString()})
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-5xl h-[80vh] flex flex-col rounded-lg">
              <DialogHeader>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pr-8">
                  <div>
                    <DialogTitle>All Recent Sales</DialogTitle>
                    <DialogDescription>
                      Showing {filteredModalData.length.toLocaleString()} of {data.length.toLocaleString()} transactions.
                    </DialogDescription>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative w-52">
                      <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search sales..."
                        className="h-8 pl-8 text-xs rounded-md"
                      />
                    </div>
                    <select
                      className="h-8 rounded-md border border-input bg-background px-2.5 py-1 text-xs ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                      value={viewAllLimit}
                      onChange={(e) => setViewAllLimit(Number(e.target.value))}
                    >
                      <option value={50}>Top 50</option>
                      <option value={100}>Top 100</option>
                      <option value={200}>Top 200</option>
                      <option value={500}>Top 500</option>
                    </select>
                  </div>
                </div>
              </DialogHeader>
              <div className="flex-1 overflow-hidden min-h-0 mt-3 border rounded-md">
                <ScrollArea className="h-full">
                  <Table>
                    <TableHeader className="sticky top-0 bg-background z-10">
                      <TableRow>
                        <TableHead>Customer</TableHead>
                        <TableHead>Category</TableHead>
                        <TableHead>Region</TableHead>
                        <TableHead>Payment</TableHead>
                        <TableHead>Date</TableHead>
                        <TableHead className="text-right">Amount</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredModalData.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={6} className="h-24 text-center text-sm text-muted-foreground">
                            No transactions match &quot;{searchQuery}&quot;.
                          </TableCell>
                        </TableRow>
                      ) : (
                        filteredModalData.map((sale, index) => (
                          <TableRow key={`${sale.name}-${sale.date ?? index}-${index}`}>
                            <TableCell className="font-medium flex items-center gap-2">
                              <Avatar className="h-7 w-7 border border-border/60">
                                <AvatarImage src={resolveAvatar(sale.name, sale.avatar)} alt={sale.name} />
                                <AvatarFallback className="text-[10px]">{getInitials(sale.name)}</AvatarFallback>
                              </Avatar>
                              <span>{sale.name}</span>
                            </TableCell>
                            <TableCell>{sale.category && sale.category !== 'N/A' ? sale.category : '—'}</TableCell>
                            <TableCell>{sale.region && sale.region !== 'N/A' ? sale.region : '—'}</TableCell>
                            <TableCell>{sale.payment_method && sale.payment_method !== 'N/A' ? sale.payment_method : '—'}</TableCell>
                            <TableCell>{sale.date && sale.date !== 'N/A' ? sale.date : '—'}</TableCell>
                            <TableCell className="text-right font-medium tabular-nums">
                              {formatAmount(sale.amount)}
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </ScrollArea>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </CardContent>
    </Card>
  );
}
