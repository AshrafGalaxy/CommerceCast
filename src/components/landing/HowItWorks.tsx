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
    <div className="w-full min-h-[164px] rounded-md bg-background/70 border border-border/70 p-3.5 flex flex-col justify-between">
      <div className="flex items-center justify-between border-b border-border/50 pb-2 mb-2">
        <span className="text-[11px] font-medium text-muted-foreground">
          CSV · JSON · Google Sheets
        </span>
        <span className="inline-flex items-center gap-1 rounded-full bg-blue-500/10 border border-blue-500/20 px-2 py-0.5 text-[10px] font-semibold text-blue-600 dark:text-blue-400">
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
              opacity: isActive ? 1 : 0.78,
              x: isActive ? 0 : -2,
            }}
            transition={{ duration: 0.25, delay: idx * 0.04 }}
            className="flex items-center justify-between gap-2 text-xs font-mono"
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="truncate text-muted-foreground">{row.source}</span>
              <span className="text-border">→</span>
              <span className="font-semibold text-blue-600 dark:text-blue-400">{row.target}</span>
            </div>
            <span className="shrink-0 text-[11px] text-foreground/80 tabular-nums">{row.sample}</span>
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
    <div className="w-full min-h-[164px] rounded-md bg-background/70 border border-border/70 p-3.5 flex flex-col justify-between">
      <div className="flex items-center justify-between border-b border-border/50 pb-2 mb-2">
        <span className="text-[11px] font-medium text-muted-foreground">
          Backtest Tournament
        </span>
        <span className="inline-flex items-center gap-1 rounded-full bg-violet-500/10 border border-violet-500/20 px-2 py-0.5 text-[10px] font-semibold text-violet-600 dark:text-violet-400">
          <span className={cn('h-1.5 w-1.5 rounded-full bg-violet-500', isActive && 'animate-pulse')} />
          P10–P90 Calibrated
        </span>
      </div>

      <div className="space-y-1.5">
        {engines.map((eng) => (
          <div
            key={eng.name}
            className={cn(
              'flex items-center justify-between rounded-md px-2.5 py-1.5 text-xs transition-colors',
              eng.winner
                ? 'bg-violet-500/10 border border-violet-500/30 text-foreground'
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
    <div className="w-full min-h-[164px] rounded-md bg-background/70 border border-border/70 p-3.5 flex flex-col justify-between">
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
              scaleY: isActive ? 1 : 0.9,
              opacity: isActive ? 1 : 0.75,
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
    activeBorder: 'border-blue-500/60 shadow-lg shadow-blue-500/10',
    idleBorder: 'border-border/70',
    topBarClass: 'bg-blue-500',
    nodeActiveClass: 'border-blue-500 bg-blue-500/15 text-blue-600 dark:text-blue-400 shadow-[0_0_16px_rgba(59,130,246,0.35)]',
    badgeClass: 'bg-blue-500/10 border-blue-500/25 text-blue-600 dark:text-blue-400',
    iconClass: 'bg-blue-500/10 border-blue-500/20 text-blue-600 dark:text-blue-400',
  },
  {
    step: '02',
    label: 'Process',
    title: 'Run ML & Statistical Engines',
    desc: 'Evaluate Prophet, XGBoost, SARIMAX, and Croston SBA via FastAPI with calibrated P10–P90 conformal intervals.',
    icon: Cpu,
    preview: AIPreview,
    activeBorder: 'border-violet-500/60 shadow-lg shadow-violet-500/10',
    idleBorder: 'border-border/70',
    topBarClass: 'bg-violet-500',
    nodeActiveClass: 'border-violet-500 bg-violet-500/15 text-violet-600 dark:text-violet-400 shadow-[0_0_16px_rgba(139,92,246,0.35)]',
    badgeClass: 'bg-violet-500/10 border-violet-500/25 text-violet-600 dark:text-violet-400',
    iconClass: 'bg-violet-500/10 border-violet-500/20 text-violet-600 dark:text-violet-400',
  },
  {
    step: '03',
    label: 'Decide',
    title: 'Act on Intelligence',
    desc: 'Turn forecasts into exact SKU reorder quantities, promotion break-even plans, and executive PDF reports.',
    icon: LineChart,
    preview: OutputPreview,
    activeBorder: 'border-emerald-500/60 shadow-lg shadow-emerald-500/10',
    idleBorder: 'border-border/70',
    topBarClass: 'bg-emerald-500',
    nodeActiveClass: 'border-emerald-500 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 shadow-[0_0_16px_rgba(16,185,129,0.35)]',
    badgeClass: 'bg-emerald-500/10 border-emerald-500/25 text-emerald-600 dark:text-emerald-400',
    iconClass: 'bg-emerald-500/10 border-emerald-500/20 text-emerald-600 dark:text-emerald-400',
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
          {/* Desktop 3-Node Synchronized Pipeline Rail (exact center alignment with cards) */}
          <div className="hidden md:block relative mb-0">
            <div className="relative grid grid-cols-3 gap-6 items-start">
              {/* Continuous horizontal rail from center of Col 1 to center of Col 3 */}
              <div
                aria-hidden
                className="absolute top-5 left-[calc(16.6667%)] right-[calc(16.6667%)] h-[2px] bg-border/70 rounded-full overflow-hidden"
              >
                <motion.div
                  className="h-full bg-gradient-to-r from-blue-500 via-violet-500 to-emerald-500"
                  initial={false}
                  animate={{ width: progressWidth }}
                  transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                />
              </div>

              {/* 3 Step Nodes + Vertical Stems */}
              {stations.map((station, idx) => {
                const isActive = idx === activeStep;
                const isCompleted = idx < activeStep;
                return (
                  <div key={station.step} className="relative z-10 flex flex-col items-center">
                    <button
                      type="button"
                      onClick={() => setActiveStep(idx)}
                      aria-label={`Inspect Step ${station.step}: ${station.title}`}
                      className={cn(
                        'flex h-10 w-10 items-center justify-center rounded-full border-2 text-xs font-bold font-mono transition-all duration-300 bg-background cursor-pointer',
                        isActive
                          ? station.nodeActiveClass
                          : isCompleted
                            ? 'border-primary/50 bg-primary/10 text-primary'
                            : 'border-border/80 text-muted-foreground hover:border-foreground/40 hover:text-foreground'
                      )}
                    >
                      {station.step}
                    </button>

                    {/* Vertical stem connecting node cleanly into card top border */}
                    <div className="relative h-7 w-[2px] bg-border/70 overflow-hidden">
                      <motion.div
                        className={cn('w-full', station.topBarClass)}
                        initial={false}
                        animate={{ height: isActive ? '100%' : '0%' }}
                        transition={{ duration: 0.35, ease: 'easeOut' }}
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
                  transition={{ duration: 0.45, delay: idx * 0.1, ease: [0.22, 1, 0.36, 1] }}
                  onMouseEnter={() => setActiveStep(idx)}
                  onClick={() => setActiveStep(idx)}
                  className={cn(
                    'group relative flex flex-col justify-between rounded-lg border bg-card/85 backdrop-blur-xl p-6 transition-all duration-300 cursor-pointer overflow-hidden',
                    isActive
                      ? station.activeBorder
                      : `${station.idleBorder} opacity-90 hover:opacity-100 hover:border-border`
                  )}
                >
                  {/* Top illuminated active edge */}
                  <div
                    className={cn(
                      'absolute inset-x-0 top-0 h-[2px] transition-opacity duration-300',
                      station.topBarClass,
                      isActive ? 'opacity-100' : 'opacity-0'
                    )}
                  />

                  <div>
                    {/* Step Badge + Icon Pod */}
                    <div className="flex items-center justify-between mb-5">
                      <span
                        className={cn(
                          'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-semibold uppercase tracking-wider',
                          station.badgeClass
                        )}
                      >
                        Step {station.step} · {station.label}
                      </span>
                      <div
                        className={cn(
                          'flex h-8 w-8 items-center justify-center rounded-md border',
                          station.iconClass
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
                  <Preview isActive={isActive} />
                </motion.div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
