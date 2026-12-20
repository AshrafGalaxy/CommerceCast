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

export const metadata: Metadata = {
  title: {
    default: 'CommerceCast',
    template: 'CommerceCast | %s',
  },
  description: 'AI-powered analytics and forecasting for e-commerce',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head />
      <body className="min-h-screen bg-background font-body antialiased">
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
              {children}
            </CurrencyProvider>
          </FirebaseClientProvider>
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
