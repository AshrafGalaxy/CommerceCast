import type { Metadata } from 'next';
import '@fontsource-variable/hanken-grotesk';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import '@fontsource/ibm-plex-mono/600.css';
import './globals.css';
import { Toaster } from '@/components/ui/toaster';
import { NetworkStatusBanner } from '@/components/network-status-banner';
import { FirebaseClientProvider } from '@/firebase';
import { CurrencyProvider } from '@/contexts/currency-context';
import { ThemeProvider } from 'next-themes';
import { CookieBanner } from '@/components/consent/CookieBanner';
import { ConsentTelemetry } from '@/components/consent/ConsentTelemetry';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://commercecast.app';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: 'CommerceCast',
  title: {
    default: 'CommerceCast · E-Commerce Demand Forecasting & Analytics',
    template: 'CommerceCast · %s',
  },
  description:
    'CommerceCast is an AI-powered e-commerce analytics platform for demand forecasting, inventory optimization, promotion unit-economics simulation, and period comparison.',
  keywords: [
    'CommerceCast',
    'e-commerce analytics',
    'demand forecasting',
    'inventory optimization',
    'promotion ROI simulator',
    'Prophet',
    'XGBoost',
    'SARIMAX',
    'conformal prediction',
  ],
  authors: [{ name: 'CommerceCast' }],
  creator: 'CommerceCast',
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: SITE_URL,
    siteName: 'CommerceCast',
    title: 'CommerceCast · E-Commerce Demand Forecasting & Analytics',
    description:
      'Forecast demand with calibrated P10-P90 intervals, optimize inventory cover, and simulate promotion unit economics.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'CommerceCast · E-Commerce Demand Forecasting & Analytics',
    description:
      'AI-powered demand forecasting, inventory health, and promotion unit economics for modern commerce teams.',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-snippet': -1,
      'max-image-preview': 'large',
    },
  },
};

const SOFTWARE_JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: 'CommerceCast',
  applicationCategory: 'BusinessApplication',
  operatingSystem: 'Web',
  description:
    'E-commerce analytics platform featuring multi-model ML demand forecasting, split-conformal intervals, inventory health scoring, and promotion unit economics.',
  url: SITE_URL,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(SOFTWARE_JSON_LD) }}
        />
      </head>
      <body className="min-h-screen bg-background font-body antialiased">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-xs focus:font-medium focus:text-primary-foreground focus:shadow-md"
        >
          Skip to main content
        </a>
        {/*
          next-themes ThemeProvider:
          - attribute="class"   → toggles .dark / .light on <html>
          - defaultTheme="dark" → dark by default
          - enableSystem        → respects prefers-color-scheme on first visit
          - disableTransitionOnChange → avoids colour-flash during switch
          It injects a tiny blocking <script> before React hydrates, which
          eliminates FOUC and hydration mismatches entirely.
        */}
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem
          disableTransitionOnChange
        >
          <FirebaseClientProvider>
            <CurrencyProvider>
              <NetworkStatusBanner />
              <div id="main-content" tabIndex={-1} className="outline-none">
                {children}
              </div>
            </CurrencyProvider>
          </FirebaseClientProvider>
          <Toaster />
          <CookieBanner />
          <ConsentTelemetry />
        </ThemeProvider>
      </body>
    </html>
  );
}
