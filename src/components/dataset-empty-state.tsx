'use client';

import Link from 'next/link';
import { Database, Sparkles, Upload } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { generateDemoStoreCsv } from '@/lib/sample-dataset';

export function buildDemoSalesStorage<T extends { fileName: string; uploadDate: string; size: number; recordCount: number; data: string }>(
  prevHistory: T[] = []
): { currentData: string; history: T[]; recordCount: number } {
  const csv = generateDemoStoreCsv();
  const recordCount = csv.trim().split('\n').length - 2;
  const entry = {
    fileName: 'demo-store-60d.csv',
    uploadDate: new Date().toISOString(),
    size: csv.length,
    recordCount,
    data: csv,
  } as T;
  const deduped = prevHistory.filter(
    (h) => !(h.fileName === entry.fileName && h.data === entry.data)
  );
  return {
    currentData: csv,
    history: [entry, ...deduped].slice(0, 10),
    recordCount,
  };
}

interface DatasetEmptyStateProps {
  title?: string;
  description?: string;
  onLoadDemo: () => void;
}

/**
 * Blank empty state shown on analytics pages when no dataset has been uploaded or loaded yet.
 */
export function DatasetEmptyState({
  title = 'No dataset loaded yet',
  description = 'Upload a sales CSV in Data Sources or load the 60-day demo store dataset to populate this view.',
  onLoadDemo,
}: DatasetEmptyStateProps) {
  return (
    <Card className="rounded-lg border-dashed">
      <CardHeader className="items-center text-center pb-2 pt-8">
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-md border border-primary/20 bg-primary/10 text-primary">
          <Database className="h-6 w-6" />
        </div>
        <CardTitle className="text-xl font-semibold">{title}</CardTitle>
        <CardDescription className="max-w-md text-sm">
          {description}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col sm:flex-row items-center justify-center gap-3 pb-8 pt-4">
        <Button asChild className="rounded-md">
          <Link href="/dashboard/data-sources">
            <Upload className="mr-2 h-4 w-4" />
            Upload Dataset
          </Link>
        </Button>
        <Button variant="outline" type="button" onClick={onLoadDemo} className="rounded-md">
          <Sparkles className="mr-2 h-4 w-4" />
          Load Demo Dataset
        </Button>
      </CardContent>
    </Card>
  );
}
