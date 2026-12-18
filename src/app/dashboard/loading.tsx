import { Skeleton } from '@/components/ui/skeleton';

export default function DashboardLoading() {
  return (
    <div className="space-y-6 p-2 sm:p-4">
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((idx) => (
          <Skeleton key={idx} className="h-32 w-full rounded-lg" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-7">
        <Skeleton className="h-80 w-full rounded-lg lg:col-span-4" />
        <Skeleton className="h-80 w-full rounded-lg lg:col-span-3" />
      </div>
    </div>
  );
}
