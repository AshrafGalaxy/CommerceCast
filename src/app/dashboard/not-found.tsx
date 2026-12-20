import Link from 'next/link';
import { Compass, Database, LayoutDashboard } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function DashboardNotFound() {
  return (
    <div className="flex min-h-[65vh] items-center justify-center p-4">
      <Card className="w-full max-w-md rounded-lg border border-border/70 bg-card/85 shadow-sm">
        <CardHeader className="text-center space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-md border border-primary/25 bg-primary/10 text-primary">
            <Compass className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
              Dashboard 404
            </p>
            <CardTitle className="text-xl font-bold tracking-tight">
              View not found
            </CardTitle>
          </div>
          <CardDescription>
            This workspace route does not exist or may have moved. Choose a section below to continue.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
          <Button asChild className="rounded-md">
            <Link href="/dashboard">
              <LayoutDashboard className="h-4 w-4" />
              Executive Dashboard
            </Link>
          </Button>
          <Button asChild variant="outline" className="rounded-md">
            <Link href="/dashboard/data-sources">
              <Database className="h-4 w-4" />
              Data Sources
            </Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
