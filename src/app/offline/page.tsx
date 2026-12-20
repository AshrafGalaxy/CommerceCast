'use client';

import Link from 'next/link';
import { ArrowLeft, LayoutDashboard, RefreshCw, WifiOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function OfflinePage() {
  const handleRetry = () => {
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4 py-12">
      <Card className="w-full max-w-md rounded-lg border border-border/70 bg-card/85 shadow-lg">
        <CardHeader className="text-center space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-md border border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400">
            <WifiOff className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
              Connection Lost
            </p>
            <CardTitle className="text-2xl font-bold tracking-tight">
              You&apos;re offline
            </CardTitle>
          </div>
          <CardDescription>
            Check your internet connection and retry. Cached datasets and local trend forecasting in your dashboard remain usable offline.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 pt-2">
          <Button onClick={handleRetry} className="w-full rounded-md">
            <RefreshCw className="h-4 w-4" />
            Retry Connection
          </Button>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <Button asChild variant="outline" className="flex-1 rounded-md">
              <Link href="/dashboard">
                <LayoutDashboard className="h-4 w-4" />
                Open Dashboard
              </Link>
            </Button>
            <Button asChild variant="ghost" className="flex-1 rounded-md">
              <Link href="/">
                <ArrowLeft className="h-4 w-4" />
                Back to Home
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
