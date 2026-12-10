import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { Logo } from '@/components/ui/Logo';

export default function TermsPage() {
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
          <h1 className="text-3xl font-semibold tracking-tight font-headline">Terms of Service</h1>
          <p className="text-xs text-muted-foreground">Last updated: December 2026</p>
        </div>

        <section className="space-y-6 text-sm text-muted-foreground leading-relaxed">
          <div className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">1. Acceptance of Terms</h2>
            <p>
              By accessing or using CommerceCast, you agree to be bound by these Terms of Service.
              If you do not agree to these terms, please do not use the platform.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">2. Use of Analytics &amp; Forecasting</h2>
            <p>
              CommerceCast provides AI-assisted demand forecasting, inventory intelligence, and
              promotion simulations for informational and planning purposes. Business decisions made
              using generated projections remain your sole responsibility.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">3. Accounts &amp; Security</h2>
            <p>
              You are responsible for maintaining the confidentiality of your account credentials
              and for all activity occurring under your workspace. Notify us promptly of any
              unauthorized access.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">4. Data Ownership</h2>
            <p>
              You retain full ownership of all sales, inventory, and store datasets you upload or
              connect to CommerceCast. We do not sell or share your proprietary business data with
              third parties.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">5. Service Availability</h2>
            <p>
              We strive to keep CommerceCast reliable and available, but features may evolve or
              undergo scheduled maintenance without prior notice.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
