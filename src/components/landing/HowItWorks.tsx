'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  CheckCircle2,
  Cpu,
  FileSpreadsheet,
  LineChart,
  TrendingUp,
  Zap,
} from 'lucide-react';
import { cn } from '@/lib/utils';

// --- STATION 1 PREVIEW: Schema Mapping & Normalization ---
const IngestPreview = ({ isActive }: { isActive: boolean }) => {
  const mappings = [
    { source: 'order_date', target: 'date', sample: '2026-03-15' },
    { source: 'sku_code', target: 'product_id', sample: 'SKU-9A3F' },
    { source: 'qty_sold', target: 'sales', sample: '128 units' },
    { source: 'gross_amt', target: 'revenue', sample: '$4,820' },
  ];

  return (
    <div className="w-full min-h-[168px] rounded-md bg-background/80 border border-border/70 p-3.5 flex flex-col justify-between transition-colors duration-300">
      <div className="flex items-center justify-between border-b border-border/50 pb-2 mb-2">
        <span className="text-[11px] font-medium text-muted-foreground">
          CSV · JSON · Google Sheets
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-500/10 border border-blue-500/25 px-2 py-0.5 text-[10px] font-semibold text-blue-600 dark:text-blue-400">
          <span className={cn('h-1.5 w-1.5 rounded-full bg-blue-500', isActive && 'animate-pulse')} />
          Normalized
        </span>
      </div>

      <div className="space-y-2">
        {mappings.map((row, idx) => (
          <motion.div
            key={row.source}
            initial={false}
            animate={{
              opacity: isActive ? 1 : 0.72,
              x: isActive ? 0 : -1,
            }}
            transition={{ duration: 0.25, delay: idx * 0.04, ease: [0.22, 1, 0.36, 1] }}
            className="flex items-center justify-between gap-2 text-xs font-mono"
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="truncate text-muted-foreground">{row.source}</span>
              <span className="text-border">→</span>
              <span className="font-semibold text-blue-600 dark:text-blue-400">{row.target}</span>
            </div>
            <span className="shrink-0 text-[11px] text-foreground/85 tabular-nums">{row.sample}</span>
          </motion.div>
        ))}
      </div>
    </div>
  );
};

// --- STATION 2 PREVIEW: Multi-Engine ML & Conformal Calibration ---
const AIPreview = ({ isActive }: { isActive: boolean }) => {
  const engines = [
    { name: 'Prophet', wmape: '4.2%', winner: true },
    { name: 'XGBoost', wmape: '4.8%', winner: false },
    { name: 'SARIMAX', wmape: '5.5%', winner: false },
  ];

  return (
    <div className="w-full min-h-[168px] rounded-md bg-background/80 border border-border/70 p-3.5 flex flex-col justify-between transition-colors duration-300">
      <div className="flex items-center justify-between border-b border-border/50 pb-2 mb-2">
        <span className="text-[11px] font-medium text-muted-foreground">
          Backtest Tournament
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-500/10 border border-violet-500/25 px-2 py-0.5 text-[10px] font-semibold text-violet-600 dark:text-violet-400">
          <span className={cn('h-1.5 w-1.5 rounded-full bg-violet-500', isActive && 'animate-pulse')} />
          P10–P90 Calibrated
        </span>
      </div>

      <div className="space-y-1.5">
        {engines.map((eng) => (
          <div
            key={eng.name}
            className={cn(
              'flex items-center justify-between rounded-md px-2.5 py-1.5 text-xs transition-all duration-300',
              eng.winner
                ? isActive
                  ? 'bg-violet-500/12 border border-violet-500/35 text-foreground'
                  : 'bg-violet-500/8 border border-violet-500/20 text-foreground'
                : 'bg-muted/30 border border-transparent text-muted-foreground'
            )}
          >
            <div className="flex items-center gap-2">
              <CheckCircle2
                className={cn(
                  'h-3.5 w-3.5 shrink-0',
                  eng.winner ? 'text-violet-600 dark:text-violet-400' : 'text-muted-foreground/40'
                )}
              />
              <span className={cn('font-medium', eng.winner && 'text-foreground')}>{eng.name}</span>
              {eng.winner && (
                <span className="rounded-sm bg-violet-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-violet-600 dark:text-violet-300">
                  Best
                </span>
              )}
            </div>
            <span className="font-mono text-[11px] tabular-nums">WMAPE {eng.wmape}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

// --- STATION 3 PREVIEW: Actionable Forecast & Playbooks ---
const OutputPreview = ({ isActive }: { isActive: boolean }) => {
  const bars = [42, 56, 50, 72, 66, 88, 82];
  const maxBar = 88;

  return (
    <div className="w-full min-h-[168px] rounded-md bg-background/80 border border-border/70 p-3.5 flex flex-col justify-between transition-colors duration-300">
      <div className="flex items-center justify-between border-b border-border/50 pb-2">
        <span className="text-[11px] font-medium text-muted-foreground">7-Day Outlook</span>
        <div className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
          <TrendingUp className="w-3.5 h-3.5" />
          <span className="text-xs font-semibold tabular-nums">+23.4%</span>
        </div>
      </div>

      <div className="flex items-end gap-1.5 h-12 my-2">
        {bars.map((h, i) => (
          <motion.div
            key={i}
            className="flex-1 rounded-sm"
            style={{
              height: `${(h / maxBar) * 100}%`,
              transformOrigin: 'bottom',
              background:
                i >= bars.length - 2
                  ? 'linear-gradient(to top, #059669, #34d399)'
                  : 'rgba(16, 185, 129, 0.28)',
            }}
            animate={{
              scaleY: isActive ? 1 : 0.88,
              opacity: isActive ? 1 : 0.72,
            }}
            transition={{ duration: 0.35, delay: i * 0.04, ease: [0.22, 1, 0.36, 1] }}
          />
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2 pt-1">
        <div className="rounded-md bg-emerald-500/10 border border-emerald-500/20 px-2 py-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-300 truncate">
          Reorder +320 units
        </div>
        <div className="rounded-md bg-muted/50 border border-border/60 px-2 py-1 text-[11px] font-medium text-foreground/90 truncate text-right tabular-nums">
          Promo ROI 3.4x
        </div>
      </div>
    </div>
  );
};

// --- STATION CONFIG ---
const stations = [
  {
    step: '01',
    label: 'Ingest',
    title: 'Sync & Normalize Data',
    desc: 'Upload CSV/TSV/JSON files, paste spreadsheet rows, or connect Google Sheets with automatic column aliasing.',
    icon: FileSpreadsheet,
    preview: IngestPreview,
    activeCardClass: 'border-blue-500/45 shadow-[0_10px_30px_-14px_rgba(59,130,246,0.28)]',
    topGlowStyle: 'radial-gradient(65% 55% at 50% 0%, rgba(59,130,246,0.12), transparent 70%)',
    stemColorClass: 'bg-blue-500',
    nodeTintClass: 'bg-blue-500/15 border-blue-500 text-blue-600 dark:text-blue-400 shadow-[0_0_16px_rgba(59,130,246,0.3)]',
    badgeClass: 'bg-blue-500/10 border-blue-500/25 text-blue-600 dark:text-blue-400',
    iconClass: 'bg-blue-500/10 border-blue-500/20 text-blue-600 dark:text-blue-400',
    pulseDotClass: 'bg-blue-500 shadow-[0_0_10px_rgba(59,130,246,0.9)]',
  },
  {
    step: '02',
    label: 'Process',
    title: 'Run ML & Statistical Engines',
    desc: 'Evaluate Prophet, XGBoost, SARIMAX, and Croston SBA via FastAPI with calibrated P10–P90 conformal intervals.',
    icon: Cpu,
    preview: AIPreview,
    activeCardClass: 'border-violet-500/45 shadow-[0_10px_30px_-14px_rgba(139,92,246,0.28)]',
    topGlowStyle: 'radial-gradient(65% 55% at 50% 0%, rgba(139,92,246,0.12), transparent 70%)',
    stemColorClass: 'bg-violet-500',
    nodeTintClass: 'bg-violet-500/15 border-violet-500 text-violet-600 dark:text-violet-400 shadow-[0_0_16px_rgba(139,92,246,0.3)]',
    badgeClass: 'bg-violet-500/10 border-violet-500/25 text-violet-600 dark:text-violet-400',
    iconClass: 'bg-violet-500/10 border-violet-500/20 text-violet-600 dark:text-violet-400',
    pulseDotClass: 'bg-violet-500 shadow-[0_0_10px_rgba(139,92,246,0.9)]',
  },
  {
    step: '03',
    label: 'Decide',
    title: 'Act on Intelligence',
    desc: 'Turn forecasts into exact SKU reorder quantities, promotion break-even plans, and executive PDF reports.',
    icon: LineChart,
    preview: OutputPreview,
    activeCardClass: 'border-emerald-500/45 shadow-[0_10px_30px_-14px_rgba(16,185,129,0.28)]',
    topGlowStyle: 'radial-gradient(65% 55% at 50% 0%, rgba(16,185,129,0.12), transparent 70%)',
    stemColorClass: 'bg-emerald-500',
    nodeTintClass: 'bg-emerald-500/15 border-emerald-500 text-emerald-600 dark:text-emerald-400 shadow-[0_0_16px_rgba(16,185,129,0.3)]',
    badgeClass: 'bg-emerald-500/10 border-emerald-500/25 text-emerald-600 dark:text-emerald-400',
    iconClass: 'bg-emerald-500/10 border-emerald-500/20 text-emerald-600 dark:text-emerald-400',
    pulseDotClass: 'bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.9)]',
  },
] as const;

export function HowItWorks() {
  const [activeStep, setActiveStep] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (isPaused) return;
    const timer = window.setInterval(() => {
      setActiveStep((prev) => (prev + 1) % stations.length);
    }, 3600);
    return () => window.clearInterval(timer);
  }, [isPaused]);

  const progressWidth = activeStep === 0 ? '0%' : activeStep === 1 ? '50%' : '100%';

  return (
    <section
      id="how-it-works"
      className="relative w-full py-24 md:py-32 bg-background overflow-hidden text-foreground"
    >
      {/* Subtle Blueprint Grid Background */}
      <div className="absolute inset-0 z-0 bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:24px_24px] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_50%,#000_70%,transparent_100%)]" />

      <div className="w-full max-w-[1300px] mx-auto px-4 md:px-8 relative z-10">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.55 }}
          className="text-center mb-14"
        >
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary border border-primary/20 text-[11px] uppercase tracking-[0.25em] font-semibold mb-5">
            <Zap className="w-3.5 h-3.5" />
            Live Processing
          </div>
          <h2 className="text-3xl md:text-5xl font-extrabold tracking-tighter font-headline text-foreground">
            From data to decisions in minutes
          </h2>
          <p className="mt-3 text-muted-foreground text-base max-w-xl mx-auto leading-relaxed">
            A synchronized three-stage pipeline from raw store exports to calibrated demand forecasts and inventory action.
          </p>
        </motion.div>

        <div
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
        >
          {/* Mobile Compact Step Switcher */}
          <div className="flex md:hidden items-center justify-center gap-2 mb-5">
            {stations.map((station, idx) => {
              const isActive = idx === activeStep;
              return (
                <button
                  key={station.step}
                  type="button"
                  onClick={() => setActiveStep(idx)}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-all',
                    isActive
                      ? station.badgeClass
                      : 'border-border/70 bg-background text-muted-foreground'
                  )}
                >
                  <span className="font-mono font-bold">{station.step}</span>
                  <span>{station.label}</span>
                </button>
              );
            })}
          </div>

          {/* Desktop 3-Node Synchronized Pipeline Rail */}
          <div className="hidden md:block relative mb-0">
            <div className="relative grid grid-cols-3 gap-6 items-start">
              {/* Continuous horizontal rail behind nodes (masked cleanly by solid bg-background node halos) */}
              <div
                aria-hidden
                className="absolute top-[20px] left-[calc(16.6667%)] right-[calc(16.6667%)] h-[2px] bg-border/60 rounded-full"
              >
                <motion.div
                  className="h-full rounded-full bg-gradient-to-r from-blue-500 via-violet-500 to-emerald-500"
                  initial={false}
                  animate={{ width: progressWidth }}
                  transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                />
                {/* Traveling signal pulse indicator along rail */}
                <motion.span
                  className={cn(
                    'absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-2 w-2 rounded-full transition-colors duration-300',
                    stations[activeStep].pulseDotClass
                  )}
                  initial={false}
                  animate={{ left: progressWidth }}
                  transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                />
              </div>

              {/* 3 Step Nodes + Vertical Stems */}
              {stations.map((station, idx) => {
                const isActive = idx === activeStep;
                const isCompleted = idx < activeStep;
                return (
                  <div key={station.step} className="relative z-10 flex flex-col items-center">
                    {/* Solid opaque backing disc prevents the rail behind from ever showing through the numbers */}
                    <div className="relative rounded-full bg-background ring-4 ring-background">
                      <button
                        type="button"
                        onClick={() => setActiveStep(idx)}
                        aria-label={`Inspect Step ${station.step}: ${station.title}`}
                        className={cn(
                          'relative flex h-10 w-10 items-center justify-center rounded-full border-2 text-xs font-bold font-mono transition-all duration-300 cursor-pointer',
                          isActive
                            ? station.nodeTintClass
                            : isCompleted
                              ? 'border-primary/60 bg-primary/10 text-primary'
                              : 'border-border/80 bg-background text-muted-foreground hover:border-foreground/40 hover:text-foreground'
                        )}
                      >
                        {station.step}
                      </button>
                    </div>

                    {/* Vertical stem connecting node cleanly into card terminal socket */}
                    <div className="relative h-7 w-[2px] bg-border/60 overflow-hidden">
                      <motion.div
                        className={cn('w-full', station.stemColorClass)}
                        initial={false}
                        animate={{ height: isActive ? '100%' : '0%' }}
                        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 3 Station Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 md:gap-6 relative z-10">
            {stations.map((station, idx) => {
              const Icon = station.icon;
              const Preview = station.preview;
              const isActive = idx === activeStep;

              return (
                <motion.div
                  key={station.step}
                  initial={{ opacity: 0, y: 24 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.45, delay: idx * 0.08, ease: [0.22, 1, 0.36, 1] }}
                  onMouseEnter={() => setActiveStep(idx)}
                  onClick={() => setActiveStep(idx)}
                  className={cn(
                    'group relative flex flex-col justify-between rounded-lg border bg-card/85 backdrop-blur-xl p-6 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer overflow-hidden',
                    isActive
                      ? `${station.activeCardClass} -translate-y-0.5`
                      : 'border-border/70 opacity-90 hover:opacity-100 hover:border-border/90 hover:-translate-y-0.5'
                  )}
                >
                  {/* Subtle top-center ambient spotlight where stem meets card */}
                  <div
                    aria-hidden
                    className={cn(
                      'pointer-events-none absolute inset-0 transition-opacity duration-500',
                      isActive ? 'opacity-100' : 'opacity-0'
                    )}
                    style={{ background: station.topGlowStyle }}
                  />

                  {/* Precision top-center terminal socket where stem plugs in */}
                  <span
                    aria-hidden
                    className={cn(
                      'hidden md:block absolute top-0 left-1/2 -translate-x-1/2 h-[3px] w-5 rounded-b-sm transition-all duration-300',
                      isActive ? station.stemColorClass : 'bg-border/60 w-3'
                    )}
                  />

                  <div className="relative z-10">
                    {/* Step Badge + Icon Pod */}
                    <div className="flex items-center justify-between mb-5">
                      <span
                        className={cn(
                          'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-semibold uppercase tracking-wider transition-colors duration-300',
                          station.badgeClass
                        )}
                      >
                        Step {station.step} · {station.label}
                      </span>
                      <div
                        className={cn(
                          'flex h-8 w-8 items-center justify-center rounded-md border transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
                          station.iconClass,
                          isActive ? 'scale-105' : 'group-hover:scale-105'
                        )}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                    </div>

                    {/* Title & Description */}
                    <h3 className="text-lg font-bold text-foreground mb-2 leading-snug">
                      {station.title}
                    </h3>
                    <p className="text-sm text-muted-foreground leading-relaxed mb-5">
                      {station.desc}
                    </p>
                  </div>

                  {/* Equal-height Live Preview */}
                  <div className="relative z-10">
                    <Preview isActive={isActive} />
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
