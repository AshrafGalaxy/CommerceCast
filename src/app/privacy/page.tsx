import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { Logo } from '@/components/ui/Logo';

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="h-16 border-b border-border/60">
        <div className="container max-w-4xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <Logo className="w-5 h-5 text-primary" />
            <span className="text-[15px] font-bold font-headline tracking-tight">CommerceCast</span>
          </Link>
          <Link
            href="/signup"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to sign up
          </Link>
        </div>
      </header>

      <main className="container max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-8">
        <div className="space-y-2 border-b border-border/60 pb-6">
          <h1 className="text-3xl font-semibold tracking-tight font-headline">Privacy Policy</h1>
          <p className="text-xs text-muted-foreground">Last updated: December 2026</p>
        </div>

        <section className="space-y-6 text-sm text-muted-foreground leading-relaxed">
          <div className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">1. Information We Collect</h2>
            <p>
              We collect only the authentication details needed to manage your account (such as your
              email address via Firebase Authentication) and any workspace configuration you choose to
              save.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">2. Browser-First Data Handling</h2>
            <p>
              Uploaded CSV and sales datasets are processed primarily in your browser session and
              sent to our forecasting engine only when you explicitly request a model run or AI
              analysis.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">3. Third-Party Services</h2>
            <p>
              Authentication and optional Google Sheets syncing rely on Google Firebase and Google
              OAuth APIs under their respective security and privacy standards.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">4. Data Retention &amp; Deletion</h2>
            <p>
              You can clear local workspace data anytime from your browser or request deletion of
              your account credentials from the Settings page.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">5. Cookies &amp; Optional Telemetry</h2>
            <p>
              CommerceCast uses essential cookies for session routing and UI layout, plus optional
              opt-in performance analytics. Review or update your preferences anytime on our{' '}
              <Link href="/cookies" className="text-foreground underline underline-offset-4 hover:text-primary">
                Cookie Policy
              </Link>{' '}
              page.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
