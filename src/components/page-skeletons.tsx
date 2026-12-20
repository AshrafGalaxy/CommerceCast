'use client';

import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

export function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      {/* Filters Bar */}
      <Card className="rounded-lg border-border/70">
        <div className="p-4 flex flex-col md:flex-row items-center gap-4 flex-wrap">
          <div className="flex items-center gap-2">
            <Skeleton className="h-4 w-4 rounded-sm" />
            <Skeleton className="h-4 w-12" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4 w-full">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-9 w-full rounded-md" />
            ))}
          </div>
        </div>
      </Card>

      {/* 5-Card Main KPI Strip */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
        {Array.from({ length: 5 }).map((_, i) => (
          <Card key={i} className="rounded-lg border-border/70">
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-4 w-4 rounded-sm" />
            </CardHeader>
            <CardContent className="space-y-2">
              <Skeleton className="h-7 w-24" />
              <Skeleton className="h-3 w-32" />
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Customer Insights Card */}
      <Card className="rounded-lg border-border/70">
        <CardHeader className="space-y-1.5">
          <Skeleton className="h-5 w-36" />
          <Skeleton className="h-3.5 w-64" />
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-5">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="space-y-2 p-2">
                <Skeleton className="h-3.5 w-28" />
                <Skeleton className="h-7 w-20" />
                {i === 4 ? (
                  <Skeleton className="h-8 w-36 rounded-md" />
                ) : (
                  <Skeleton className="h-3 w-24" />
                )}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Product Performance & Slow Moving Inventory */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
        <Card className="lg:col-span-2 rounded-lg border-border/70">
          <CardHeader className="space-y-1.5">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-3.5 w-48" />
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="space-y-1.5">
                <Skeleton className="h-3.5 w-32" />
                <Skeleton className="h-7 w-20" />
              </div>
              <Skeleton className="h-8 w-8 rounded-md" />
            </div>
            <Skeleton className="h-3 w-48" />
          </CardContent>
        </Card>
        <Card className="lg:col-span-5 rounded-lg border-border/70">
          <CardHeader className="space-y-1.5">
            <Skeleton className="h-5 w-44" />
            <Skeleton className="h-3.5 w-72" />
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="p-3 border border-border/70 rounded-lg space-y-3">
                  <Skeleton className="h-4 w-20" />
                  <div className="flex justify-between items-center">
                    <Skeleton className="h-3 w-10" />
                    <Skeleton className="h-4 w-8" />
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Financial Health Strip (COGS, Gross Profit, Net Profit, Break-Even) */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={i} className="rounded-lg border-border/70">
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-4 w-4 rounded-sm" />
            </CardHeader>
            <CardContent className="space-y-2">
              <Skeleton className="h-7 w-28" />
              {i === 2 ? (
                <Skeleton className="h-8 w-36 rounded-md" />
              ) : (
                <Skeleton className="h-3 w-28" />
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Sales Over Time + Sales by Region Pie */}
      <div className="grid gap-4 lg:grid-cols-7">
        <Card className="lg:col-span-4 rounded-lg border-border/70">
          <CardHeader className="space-y-1.5">
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-3.5 w-40" />
          </CardHeader>
          <CardContent>
            <Skeleton className="h-[260px] w-full rounded-md" />
          </CardContent>
        </Card>
        <Card className="lg:col-span-3 rounded-lg border-border/70">
          <CardHeader className="space-y-1.5">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-3.5 w-52" />
          </CardHeader>
          <CardContent className="flex flex-col sm:flex-row items-center justify-center gap-6 py-4">
            <Skeleton className="h-40 w-40 rounded-full shrink-0" />
            <div className="space-y-2.5 w-full max-w-[140px]">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="flex items-center gap-2">
                  <Skeleton className="h-2.5 w-2.5 rounded-full shrink-0" />
                  <Skeleton className="h-3 w-full" />
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 2x2 Breakdown Charts */}
      <div className="grid gap-4 md:grid-cols-2">
        {Array.from({ length: 2 }).map((_, i) => (
          <Card key={i} className="rounded-lg border-border/70">
            <CardHeader className="space-y-1.5">
              <Skeleton className="h-5 w-44" />
              <Skeleton className="h-3.5 w-52" />
            </CardHeader>
            <CardContent className="flex items-center justify-center gap-6 py-4">
              <Skeleton className="h-36 w-36 rounded-full shrink-0" />
              <div className="space-y-2 w-28">
                {Array.from({ length: 4 }).map((__, j) => (
                  <Skeleton key={j} className="h-3 w-full" />
                ))}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card className="rounded-lg border-border/70">
          <CardHeader className="space-y-1.5">
            <Skeleton className="h-5 w-36" />
            <Skeleton className="h-3.5 w-48" />
          </CardHeader>
          <CardContent className="flex items-center justify-center gap-6 py-4">
            <Skeleton className="h-36 w-36 rounded-full shrink-0" />
            <div className="space-y-2 w-28">
              {Array.from({ length: 3 }).map((_, j) => (
                <Skeleton key={j} className="h-3 w-full" />
              ))}
            </div>
          </CardContent>
        </Card>
        <Card className="rounded-lg border-border/70">
          <CardHeader className="space-y-1.5">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-3.5 w-52" />
          </CardHeader>
          <CardContent>
            <Skeleton className="h-[200px] w-full rounded-md" />
          </CardContent>
        </Card>
      </div>

      {/* Recent Sales */}
      <Card className="rounded-lg border-border/70">
        <CardHeader className="flex flex-row items-center justify-between">
          <div className="space-y-1.5">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-3.5 w-44" />
          </div>
          <Skeleton className="h-8 w-24 rounded-md" />
        </CardHeader>
        <CardContent className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Skeleton className="h-9 w-9 rounded-full" />
                <div className="space-y-1.5">
                  <Skeleton className="h-3.5 w-28" />
                  <Skeleton className="h-3 w-40" />
                </div>
              </div>
              <Skeleton className="h-4 w-16" />
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

export function DataSourcesSkeleton() {
  return (
    <div className="space-y-6">
      {/* Balanced 2x2 Row-Aligned Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* ROW 1 LEFT: Import Dataset */}
        <Card className="rounded-lg border-border/70 flex flex-col">
          <CardHeader className="pb-4 space-y-1.5">
            <Skeleton className="h-3 w-12" />
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-3.5 w-72" />
          </CardHeader>
          <CardContent className="flex-1 flex flex-col space-y-4">
            <Skeleton className="h-9 w-full rounded-md" />
            <div className="space-y-2">
              <Skeleton className="h-3.5 w-40" />
              <div className="flex items-center justify-between gap-3 min-h-[72px] px-3.5 py-3 rounded-md border border-dashed border-border/70 bg-muted/20">
                <div className="space-y-1.5 flex-1">
                  <Skeleton className="h-3.5 w-56" />
                  <Skeleton className="h-3 w-40" />
                </div>
                <Skeleton className="h-6 w-16 rounded-md shrink-0" />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Skeleton className="h-8 w-28 rounded-md" />
              <Skeleton className="h-8 w-36 rounded-md" />
              <Skeleton className="h-8 w-28 rounded-md" />
            </div>
          </CardContent>
        </Card>

        {/* ROW 1 RIGHT: Cloud & Remote Sync */}
        <Card className="rounded-lg border-border/70 flex flex-col">
          <CardHeader className="pb-4 space-y-1.5">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-3.5 w-72" />
          </CardHeader>
          <CardContent className="flex-1 flex flex-col space-y-4">
            <Skeleton className="h-9 w-full rounded-md" />
            <div className="rounded-md border border-dashed border-border/70 bg-muted/20 p-3.5 space-y-2 min-h-[84px]">
              <Skeleton className="h-3.5 w-36" />
              <Skeleton className="h-3 w-64" />
              <Skeleton className="h-3 w-56" />
            </div>
            <div className="flex items-center justify-between gap-3 pt-1">
              <Skeleton className="h-3 w-36" />
              <Skeleton className="h-8 w-40 rounded-md shrink-0" />
            </div>
          </CardContent>
        </Card>

        {/* ROW 2 LEFT: Upload History */}
        <Card className="rounded-lg border-border/70 flex flex-col">
          <CardHeader className="pb-4 space-y-1.5">
            <Skeleton className="h-3 w-14" />
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-3.5 w-64" />
          </CardHeader>
          <CardContent>
            <div className="divide-y divide-border/60 rounded-md border border-border/70 bg-muted/15">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                  <div className="space-y-1.5 flex-1">
                    <div className="flex items-center gap-2">
                      <Skeleton className="h-4 w-36" />
                      {i === 0 && <Skeleton className="h-4 w-12 rounded-full" />}
                    </div>
                    <Skeleton className="h-3 w-48" />
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Skeleton className="h-8 w-20 rounded-md" />
                    <Skeleton className="h-8 w-8 rounded-md" />
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* ROW 2 RIGHT: Dataset Health & Preview */}
        <Card className="rounded-lg border-border/70 flex flex-col">
          <CardHeader className="pb-3 space-y-1.5">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-5 w-44" />
            <Skeleton className="h-3.5 w-64" />
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-1.5">
              <Skeleton className="h-5 w-32 rounded-md" />
              <Skeleton className="h-5 w-28 rounded-md" />
              <Skeleton className="h-5 w-24 rounded-md" />
            </div>
            <div className="rounded-md border border-border/70 p-2 space-y-2">
              <div className="grid grid-cols-4 gap-3 pb-1 border-b border-border/60">
                <Skeleton className="h-3.5 w-12" />
                <Skeleton className="h-3.5 w-12" />
                <Skeleton className="h-3.5 w-12 ml-auto" />
                <Skeleton className="h-3.5 w-14 ml-auto" />
              </div>
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="grid grid-cols-4 gap-3 py-1">
                  <Skeleton className="h-3.5 w-20" />
                  <Skeleton className="h-3.5 w-16" />
                  <Skeleton className="h-3.5 w-10 ml-auto" />
                  <Skeleton className="h-3.5 w-14 ml-auto" />
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Full-Width Schema & Column Aliases Card */}
        <Card className="rounded-lg border-border/70 lg:col-span-2">
          <CardHeader className="pb-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div className="space-y-1.5">
                <Skeleton className="h-3 w-14" />
                <Skeleton className="h-5 w-60" />
                <Skeleton className="h-3.5 w-72" />
              </div>
              <Skeleton className="h-9 w-full sm:w-64 rounded-md" />
            </div>
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-20 w-full rounded-md" />
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export function ForecastingSkeleton() {
  return (
    <div className="space-y-6">
      {/* Configuration Card (3x2 Parameter Grid + 2 Action Buttons) */}
      <Card className="rounded-lg border-border/70">
        <CardHeader className="pb-4 space-y-1.5">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-3.5 w-80 max-w-full" />
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="space-y-1.5">
                <Skeleton className="h-3.5 w-32" />
                <Skeleton className="h-9 w-full rounded-md" />
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Skeleton className="h-8 w-36 rounded-md" />
            <Skeleton className="h-8 w-44 rounded-md" />
          </div>
        </CardContent>
      </Card>

      {/* 4-Card Forecast Summary KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={i} className="rounded-lg border-border/70">
            <CardHeader className="flex flex-row items-center justify-between pb-1.5 space-y-0">
              <Skeleton className="h-3.5 w-28" />
              <Skeleton className="h-4 w-4 rounded-sm" />
            </CardHeader>
            <CardContent className="space-y-1.5">
              <Skeleton className="h-7 w-24" />
              <Skeleton className="h-3 w-28" />
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Forecast Chart Card */}
      <Card className="rounded-lg border-border/70">
        <CardHeader className="flex flex-wrap flex-row items-center justify-between gap-3">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <Skeleton className="h-5 w-64" />
              <Skeleton className="h-5 w-24 rounded-md" />
            </div>
            <Skeleton className="h-3.5 w-80 max-w-full" />
          </div>
          <Skeleton className="h-8 w-28 rounded-md" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-[340px] w-full rounded-md" />
        </CardContent>
      </Card>
    </div>
  );
}

export function InventorySkeleton() {
  return (
    <div className="space-y-6">
      {/* 4-Card KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={i} className="rounded-lg border-border/70">
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <Skeleton className="h-3.5 w-28" />
              <Skeleton className="h-4 w-4 rounded-sm" />
            </CardHeader>
            <CardContent className="space-y-1.5">
              <Skeleton className="h-7 w-20" />
              <Skeleton className="h-3 w-36" />
            </CardContent>
          </Card>
        ))}
      </div>

      {/* SKU Replenishment Matrix */}
      <Card className="rounded-lg border-border/70">
        <CardHeader className="pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-1.5">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-3.5 w-80 max-w-full" />
            </div>
            <Skeleton className="h-5 w-36 rounded-full" />
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Toolbar inside CardContent */}
          <div className="flex flex-wrap gap-3 items-center justify-between">
            <Skeleton className="h-9 w-full sm:w-64 rounded-md" />
            <div className="flex flex-wrap items-center gap-2.5">
              <Skeleton className="h-9 w-[160px] rounded-md" />
              <Skeleton className="h-9 w-[155px] rounded-md" />
              <Skeleton className="h-9 w-[155px] rounded-md" />
            </div>
          </div>

          {/* Bordered SKU Table */}
          <div className="rounded-md border border-border/70 divide-y divide-border/60">
            <div className="grid grid-cols-6 gap-4 px-4 py-2.5 bg-muted/20">
              <Skeleton className="h-3.5 w-20" />
              <Skeleton className="h-3.5 w-16" />
              <Skeleton className="h-3.5 w-20" />
              <Skeleton className="h-3.5 w-14" />
              <Skeleton className="h-3.5 w-20" />
              <Skeleton className="h-3.5 w-16 ml-auto" />
            </div>
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="grid grid-cols-6 gap-4 items-center px-4 py-3">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-3.5 w-20" />
                <Skeleton className="h-3.5 w-16" />
                <Skeleton className="h-5 w-20 rounded-full" />
                <Skeleton className="h-3.5 w-14" />
                <Skeleton className="h-7 w-20 rounded-md ml-auto" />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export function PromotionsSkeleton() {
  return (
    <div className="space-y-6">
      {/* 4-Card KPI Strip (no right icon, matching real cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={i} className="rounded-lg border-border/70">
            <CardHeader className="pb-2">
              <Skeleton className="h-4 w-28" />
            </CardHeader>
            <CardContent className="space-y-1.5">
              <Skeleton className="h-7 w-20" />
              <Skeleton className="h-3 w-32" />
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Recommended Opportunities Section */}
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Skeleton className="h-4 w-4 rounded-sm" />
          <Skeleton className="h-5 w-52" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <Card key={i} className="rounded-lg border-border/70 border-l-4 border-l-muted flex flex-col justify-between">
              <CardHeader className="pb-3 space-y-2">
                <div className="flex items-center justify-between">
                  <Skeleton className="h-5 w-24 rounded-full" />
                  <Skeleton className="h-3.5 w-16" />
                </div>
                <Skeleton className="h-5 w-44" />
                <Skeleton className="h-3.5 w-32" />
              </CardHeader>
              <CardContent className="space-y-2">
                <Skeleton className="h-3.5 w-full" />
                <Skeleton className="h-3.5 w-5/6" />
                <Skeleton className="h-3.5 w-2/3" />
              </CardContent>
              <div className="p-6 pt-0">
                <Skeleton className="h-8 w-full rounded-md" />
              </div>
            </Card>
          ))}
        </div>
      </div>

      {/* Promotion Builder + Unit Economics Impact Simulator */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
        <Card className="lg:col-span-2 rounded-lg border-border/70 lg:min-h-[470px] flex flex-col">
          <CardHeader className="pb-4 space-y-1.5">
            <Skeleton className="h-3 w-14" />
            <Skeleton className="h-5 w-36" />
            <Skeleton className="h-3.5 w-20" />
          </CardHeader>
          <CardContent className="flex-1 flex flex-col justify-between space-y-5">
            <div className="space-y-4">
              <Skeleton className="h-3.5 w-48" />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="p-4 border border-border/70 rounded-lg space-y-2">
                    <Skeleton className="h-5 w-5 rounded-sm" />
                    <Skeleton className="h-4 w-28" />
                    <Skeleton className="h-3 w-full" />
                  </div>
                ))}
              </div>
              <Skeleton className="h-28 w-full rounded-lg" />
            </div>
            <div className="flex justify-end pt-2">
              <Skeleton className="h-8 w-28 rounded-md" />
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-lg border-border/70 lg:min-h-[470px] flex flex-col">
          <CardHeader className="pb-4 space-y-1.5">
            <Skeleton className="h-3 w-16" />
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-3.5 w-48" />
          </CardHeader>
          <CardContent className="flex-1 space-y-4">
            <Skeleton className="h-16 w-full rounded-md" />
            <Skeleton className="h-9 w-36" />
            <div className="grid grid-cols-2 gap-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-14 w-full rounded-md" />
              ))}
            </div>
            <Skeleton className="h-3 w-full rounded-full" />
            <Skeleton className="h-9 w-full rounded-md" />
          </CardContent>
        </Card>
      </div>

      {/* Inline Campaign Log */}
      <Card className="rounded-lg border-border/70">
        <CardHeader className="pb-3 space-y-1.5">
          <Skeleton className="h-3 w-16" />
          <Skeleton className="h-5 w-28" />
          <Skeleton className="h-3.5 w-72" />
        </CardHeader>
        <CardContent>
          <div className="rounded-md border border-border/70 divide-y divide-border/60">
            <div className="grid grid-cols-5 gap-4 px-4 py-2.5 bg-muted/20">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-3.5 w-16" />
              <Skeleton className="h-3.5 w-14" />
              <Skeleton className="h-3.5 w-12 ml-auto" />
              <Skeleton className="h-3.5 w-12 ml-auto" />
            </div>
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="grid grid-cols-5 gap-4 items-center px-4 py-3">
                <Skeleton className="h-4 w-36" />
                <Skeleton className="h-3.5 w-20" />
                <Skeleton className="h-5 w-16 rounded-full" />
                <Skeleton className="h-3.5 w-12 ml-auto" />
                <Skeleton className="h-3.5 w-10 ml-auto" />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export function ComparisonSkeleton() {
  return (
    <div className="space-y-6">
      {/* Comparison Setup Card */}
      <Card className="rounded-lg border-border/70">
        <CardHeader className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1.5">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-3.5 w-64" />
            </div>
            <div className="flex gap-1.5">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-7 w-20 rounded-md" />
              ))}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto_1fr] gap-4 items-center">
            <Skeleton className="h-24 w-full rounded-md" />
            <Skeleton className="h-9 w-14 rounded-md mx-auto" />
            <Skeleton className="h-24 w-full rounded-md" />
          </div>
        </CardContent>
      </Card>

      {/* 4-Card KPI Strip */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={i} className="rounded-lg border-border/70">
            <CardContent className="pt-5 pb-5 space-y-2">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-7 w-28" />
              <Skeleton className="h-3 w-36" />
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Daily Trend + 2 Bar Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="lg:col-span-2 rounded-lg border-border/70">
          <CardHeader className="space-y-1.5">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-3.5 w-64" />
          </CardHeader>
          <CardContent>
            <Skeleton className="h-[320px] w-full rounded-md" />
          </CardContent>
        </Card>
        {Array.from({ length: 2 }).map((_, i) => (
          <Card key={i} className="rounded-lg border-border/70">
            <CardHeader className="space-y-1.5">
              <Skeleton className="h-5 w-36" />
              <Skeleton className="h-3.5 w-52" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-[260px] w-full rounded-md" />
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function ReportsSkeleton() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
      {/* Left Configuration & Data Export Column */}
      <div className="lg:col-span-1 space-y-6">
        <Card className="rounded-lg border-border/70">
          <CardHeader className="space-y-1.5">
            <Skeleton className="h-5 w-28" />
            <Skeleton className="h-3.5 w-56" />
          </CardHeader>
          <CardContent className="space-y-5">
            {/* Report Title */}
            <div className="space-y-2">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-9 w-full rounded-md" />
            </div>
            {/* Report Period */}
            <div className="space-y-2">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-9 w-56 rounded-md" />
            </div>
            {/* Report Scope Segmented Toggle */}
            <div className="space-y-2">
              <Skeleton className="h-3.5 w-24" />
              <div className="grid grid-cols-2 gap-1.5 rounded-md border border-border/70 bg-muted/30 p-1">
                <Skeleton className="h-7 w-full rounded-md" />
                <Skeleton className="h-7 w-full rounded-md" />
              </div>
            </div>
            {/* Content Sections (Checkbox + Label + Status Badge) */}
            <div className="space-y-3">
              <Skeleton className="h-3.5 w-28" />
              <div className="space-y-2.5">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Skeleton className="h-4 w-4 rounded-sm" />
                      <Skeleton className="h-3.5 w-32" />
                    </div>
                    <Skeleton className="h-4 w-12 rounded-full" />
                  </div>
                ))}
              </div>
            </div>
            {/* Download PDF CTA */}
            <Skeleton className="h-9 w-full rounded-md" />
          </CardContent>
        </Card>

        {/* Data Export Card (5 Export Action Buttons) */}
        <Card className="rounded-lg border-border/70">
          <CardHeader className="space-y-1.5">
            <Skeleton className="h-5 w-24" />
            <Skeleton className="h-3.5 w-52" />
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-2.5">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-8 w-full rounded-md" />
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Right Live Preview (A4 Sheet Layout) */}
      <div className="lg:col-span-2 bg-muted/30 p-5 sm:p-6 rounded-lg border border-border/70 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1.5">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-3 w-56" />
          </div>
          <div className="flex items-center gap-1 rounded-md border border-border/70 bg-background p-0.5">
            <Skeleton className="h-7 w-10 rounded-md" />
            <Skeleton className="h-7 w-11 rounded-md" />
            <Skeleton className="h-7 w-11 rounded-md" />
          </div>
        </div>

        {/* Simulated A4 Page Sheet */}
        <div className="mx-auto max-w-[680px] rounded-sm border border-border/70 bg-background p-6 sm:p-8 shadow-sm space-y-6">
          <div className="flex items-start justify-between border-b border-border/60 pb-4">
            <div className="space-y-2">
              <Skeleton className="h-6 w-56" />
              <Skeleton className="h-3.5 w-40" />
            </div>
            <Skeleton className="h-5 w-24 rounded-full" />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-16 w-full rounded-md" />
            ))}
          </div>
          <div className="space-y-2">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-11/12" />
            <Skeleton className="h-3 w-4/5" />
          </div>
          <Skeleton className="h-44 w-full rounded-md" />
          <div className="space-y-2">
            <Skeleton className="h-4 w-32" />
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-8 w-full rounded-sm" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
