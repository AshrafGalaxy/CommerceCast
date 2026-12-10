'use client';

import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { PiShoppingBagDuotone, PiBrainDuotone } from 'react-icons/pi';
import { AnimatedDashboardMock } from './AnimatedDashboardMock';
import { Button } from '@/components/ui/button';
import { motion, AnimatePresence } from 'framer-motion';
import { useEffect, useState } from 'react';

const PHRASES = [
  'Forecast demand.',
  'Prevent stockouts.',
  'Simulate promotions.',
  'Optimize inventory.',
];

function Typewriter() {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setIndex((prev) => (prev + 1) % PHRASES.length);
    }, 2800);
    return () => clearInterval(interval);
  }, []);

  return (
    <span className="inline-grid w-[240px] text-left">
      <AnimatePresence mode="popLayout">
        <motion.span
          key={index}
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -15 }}
          transition={{ duration: 0.4, ease: 'easeOut' }}
          className="col-start-1 row-start-1 font-bold text-foreground"
        >
          {PHRASES[index]}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

const ECommerceIcon = () => (
  <PiShoppingBagDuotone 
    className="inline-block w-[1.1em] h-[1.1em] -mt-[0.1em] mx-[0.1em] text-blue-500 drop-shadow-md animate-float" 
  />
);

const BrainIcon = () => (
  <PiBrainDuotone 
    className="inline-block w-[1.15em] h-[1.15em] -mt-[0.1em] mx-[0.1em] text-indigo-500 drop-shadow-md animate-float" 
    style={{ animationDuration: '6s', animationDelay: '1s' }}
  />
);



export function HeroSection() {
  return (
    <div className="relative w-full bg-background">
      {/* Subtle static ambient backdrop */}
      <div className="absolute inset-x-0 top-0 h-[640px] overflow-hidden pointer-events-none -z-10">
        <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-[780px] h-[360px] rounded-full bg-primary/8 blur-[120px] opacity-60 dark:opacity-40" />
        <div
          aria-hidden
          className="absolute inset-0 opacity-[0.025] dark:opacity-[0.04]"
          style={{
            backgroundImage: `radial-gradient(circle, currentColor 1px, transparent 1px)`,
            backgroundSize: '40px 40px',
          }}
        />
      </div>

      <section className="relative w-full pt-28 pb-16 sm:pt-32 sm:pb-24 z-20">
        <div className="container max-w-7xl mx-auto px-4 sm:px-6 flex flex-col items-center gap-12">
          {/* HEADER LAYER */}
          <div className="w-full flex flex-col items-center text-center gap-6">
            {/* Eyebrow badge */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-card/80 px-3.5 py-1 text-xs font-medium text-muted-foreground"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-primary" />
              Autonomous Demand &amp; Inventory Intelligence
            </motion.div>

            {/* Headline */}
            <motion.h1
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.08 }}
              className="flex flex-col items-center justify-center max-w-5xl text-4xl sm:text-5xl md:text-6xl lg:text-[4.75rem] font-semibold tracking-tighter font-headline leading-[1.05]"
            >
              <span className="inline-flex items-center flex-wrap justify-center md:flex-nowrap">
                The <ECommerceIcon /> e-commerce brain <BrainIcon />
              </span>
              <span className="bg-clip-text text-transparent bg-gradient-to-br from-blue-500 via-primary to-indigo-500 mt-1.5">
                that never sleeps.
              </span>
            </motion.h1>

            {/* Sub-headline with Typewriter */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.15 }}
              className="flex flex-col md:flex-row items-center gap-2 text-lg sm:text-xl text-muted-foreground leading-relaxed"
            >
              <span>Connect your store in minutes.</span>
              <Typewriter />
            </motion.div>

            {/* CTAs */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.22 }}
              className="flex flex-col sm:flex-row items-center gap-3 mt-1"
            >
              <Button asChild size="lg" className="font-semibold">
                <Link href="/signup">
                  Start free trial
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg" className="font-medium text-foreground">
                <Link href="/login">Book a demo</Link>
              </Button>
            </motion.div>
          </div>

          {/* DASHBOARD SHOWCASE */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.25 }}
            className="w-full max-w-6xl aspect-video flex flex-col"
          >
            <div className="relative w-full h-full rounded-lg border border-border/70 bg-card/90 shadow-2xl overflow-hidden flex flex-col">
              {/* Top Bar */}
              <div className="w-full h-11 border-b border-border/50 flex items-center px-4 gap-2 bg-muted/30 shrink-0">
                <div className="w-2.5 h-2.5 rounded-full bg-red-500/85" />
                <div className="w-2.5 h-2.5 rounded-full bg-amber-500/85" />
                <div className="w-2.5 h-2.5 rounded-full bg-emerald-500/85" />
                <div className="flex-1 flex justify-center">
                  <div className="h-6 w-60 rounded-md bg-muted/60 border border-border/40 text-[11px] flex items-center justify-center text-muted-foreground font-mono tracking-wide">
                    app.commercecast.ai/dashboard
                  </div>
                </div>
                <div className="w-12" />
              </div>

              <AnimatedDashboardMock isExpanded />
            </div>
          </motion.div>
        </div>
      </section>
    </div>
  );
}
