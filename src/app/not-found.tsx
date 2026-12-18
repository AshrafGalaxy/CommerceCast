import Link from 'next/link';
import { ArrowLeft, Compass, LayoutDashboard } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4 py-12">
      <Card className="w-full max-w-md rounded-lg border border-border/60 bg-card/80 backdrop-blur-sm shadow-lg">
        <CardHeader className="text-center space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-md border border-primary/25 bg-primary/10 text-primary">
            <Compass className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
              Error 404
            </p>
            <CardTitle className="text-2xl font-bold tracking-tight">
              Page not found
            </CardTitle>
          </div>
          <CardDescription>
            The page you requested does not exist or may have been moved.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
          <Button asChild variant="outline" className="rounded-md">
            <Link href="/">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Home
            </Link>
          </Button>
          <Button asChild className="rounded-md">
            <Link href="/dashboard">
              <LayoutDashboard className="mr-2 h-4 w-4" />
              Open Dashboard
            </Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
