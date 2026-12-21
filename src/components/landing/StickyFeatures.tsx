'use client';

import { useRef, useState } from 'react';
import { motion, AnimatePresence, useScroll, useMotionValueEvent } from 'framer-motion';
import { TrendingUp, Package, Zap, Activity, Box, Percent } from 'lucide-react';
import { cn } from '@/lib/utils';

// ─── Feature data (Unified Blue / Cyan Theme) ────────────────────────────────

const features = [
  {
    id: 'forecasting',
    title: 'AI-Powered\nForecasting',
    description:
      'Ensemble models predict future demand with up to 95% accuracy — analysing historical data, seasonality, and live market signals in real time.',
    icon: TrendingUp,
    accentFrom: 'from-blue-500/20',
    accentTo: 'to-cyan-500/5',
    iconColor: 'text-blue-600 dark:text-blue-400',
  },
  {
    id: 'inventory',
    title: 'Smart Inventory\nOptimisation',
    description:
      'Never overstock or stock out again. CommerceCast dynamically sets safety thresholds and reorder points based on real-time velocity across all SKUs.',
    icon: Package,
    accentFrom: 'from-sky-500/20',
    accentTo: 'to-blue-600/5',
    iconColor: 'text-sky-600 dark:text-sky-400',
  },
  {
    id: 'promotion',
    title: 'Real-time Promotion\nSimulator',
    description:
      'Test your next big sale before it goes live. Simulate margin impact, conversion lift, and inventory drain — all in seconds, before a single dollar is spent.',
    icon: Zap,
    accentFrom: 'from-blue-600/20',
    accentTo: 'to-sky-500/5',
    iconColor: 'text-blue-600 dark:text-blue-400',
  },
] as const;

// ─── Visuals ──────────────────────────────────────────────────────────────────

const VisualForecasting = () => {
  const pts = [28, 44, 36, 60, 52, 74, 88, 102, 94, 116, 130, 148, 140, 160, 175];
  const W = 480;
  const H = 220;
  const max = Math.max(...pts);
  const min = Math.min(...pts);
  const sy = (v: number) => H - ((v - min) / (max - min)) * H * 0.72 - H * 0.12;
  const sx = (i: number) => (i / (pts.length - 1)) * (W - 24) + 12;
  const linePath = pts.map((v, i) => `${i === 0 ? 'M' : 'L'} ${sx(i)} ${sy(v)}`).join(' ');
  const areaPath = `${linePath} L ${sx(pts.length - 1)} ${H} L ${sx(0)} ${H} Z`;

  return (
    <div className="w-full h-full flex flex-col p-4 sm:p-6 bg-card border border-border/80 rounded-lg shadow-[0_8px_32px_rgba(0,0,0,0.10)] overflow-hidden relative">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-5">
        <div className="flex items-center gap-2">
          <Activity className="w-5 h-5 text-blue-600 dark:text-blue-400" />
          <span className="font-bold text-sm sm:text-base">Demand Projection — Q4</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] sm:text-xs font-mono bg-blue-500/10 text-blue-600 dark:text-blue-400 px-2.5 py-1 rounded-md font-semibold border border-blue-500/20">
            95% Confidence Interval
          </span>
          <span className="relative flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-blue-500" />
          </span>
        </div>
      </div>

      <div className="relative flex-1 mb-5 border border-border/50 rounded-md bg-muted/10 p-2 sm:p-4 overflow-hidden">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-full overflow-visible">
          <defs>
            <linearGradient id="fg-area" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#3b82f6" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="fg-line" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#2563eb" />
              <stop offset="100%" stopColor="#06b6d4" />
            </linearGradient>
            <pattern id="sf-grid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M 40 0 L 0 0 0 40" fill="none" stroke="currentColor" strokeWidth="0.5" className="text-border" strokeDasharray="2 2" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#sf-grid)" />
          <motion.path
            d={areaPath}
            fill="url(#fg-area)"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.4 }}
          />
          <motion.path
            d={linePath}
            fill="none"
            stroke="url(#fg-line)"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
          />
          <circle
            cx={sx(pts.length - 1)}
            cy={sy(pts[pts.length - 1])}
            r="5"
            fill="#06b6d4"
            stroke="#fff"
            strokeWidth="2"
          />
        </svg>

        <div className="absolute right-3 top-3 text-[10px] sm:text-xs font-semibold text-sky-600 dark:text-sky-400 bg-sky-500/10 border border-sky-500/25 px-2.5 py-1 rounded-md backdrop-blur-sm tabular-nums">
          +42% Surge Expected ↑
        </div>
        <div className="absolute left-3 bottom-3 text-[10px] font-medium text-blue-600 dark:text-blue-400 bg-background/85 border border-blue-500/25 px-2.5 py-1 rounded-md backdrop-blur-sm">
          P10–P90 Calibrated
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Avg Accuracy', value: '95.2%', delta: '+1.4%', color: 'text-blue-600 dark:text-blue-400' },
          { label: 'MAPE', value: '3.1%', delta: '-0.4%', color: 'text-foreground' },
          { label: 'SKUs Tracked', value: '3,140', delta: '+120', color: 'text-blue-600 dark:text-blue-400' },
          { label: 'Lost Sales Saved', value: '$42.5k', delta: '+12%', color: 'text-emerald-600 dark:text-emerald-400' },
        ].map((kpi, i) => (
          <div
            key={i}
            className="rounded-md border border-border/60 bg-muted/25 px-3 py-2.5 transition-colors"
          >
            <div className="text-[10px] sm:text-xs font-medium text-muted-foreground mb-1">{kpi.label}</div>
            <div className="flex items-baseline gap-1.5 tabular-nums">
              <div className={`text-sm sm:text-base font-extrabold ${kpi.color}`}>{kpi.value}</div>
              <div className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400">{kpi.delta}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

const VisualInventory = () => {
  const skus = [
    { name: 'Classic Tee — Black', stock: 1240, max: 2000, status: 'Healthy', dos: '45 Days', barClass: 'from-blue-600 to-cyan-500', dotClass: 'bg-emerald-500', textClass: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/20' },
    { name: 'Denim Jacket — M', stock: 12, max: 200, status: 'Reorder Alert', dos: '1.5 Days', barClass: 'from-red-500 to-amber-500', dotClass: 'bg-red-500', textClass: 'text-red-600 dark:text-red-400 bg-red-500/10 border-red-500/20' },
    { name: 'Canvas Tote', stock: 450, max: 600, status: 'Healthy', dos: '32 Days', barClass: 'from-blue-600 to-cyan-500', dotClass: 'bg-emerald-500', textClass: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/20' },
    { name: 'Hoodie — Slate', stock: 88, max: 300, status: 'Low Stock', dos: '8 Days', barClass: 'from-amber-500 to-yellow-400', dotClass: 'bg-amber-500', textClass: 'text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/20' },
    { name: 'Beanie — Navy', stock: 950, max: 1000, status: 'Overstock', dos: '120+ Days', barClass: 'from-blue-500 to-sky-400', dotClass: 'bg-blue-500', textClass: 'text-blue-600 dark:text-blue-400 bg-blue-500/10 border-blue-500/20' },
  ];

  return (
    <div className="w-full h-full flex flex-col p-4 sm:p-6 bg-card border border-border/80 rounded-lg shadow-[0_8px_32px_rgba(0,0,0,0.10)] overflow-hidden relative">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-5">
        <div className="flex items-center gap-2">
          <Box className="w-5 h-5 text-sky-600 dark:text-sky-400" />
          <span className="font-bold text-sm sm:text-base">SKU Health Dashboard</span>
        </div>
        <span className="text-[10px] sm:text-xs font-mono bg-sky-500/10 text-sky-600 dark:text-sky-400 px-2.5 py-1 rounded-md font-semibold border border-sky-500/20 flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-sky-500 animate-pulse" />
          LIVE SYNC
        </span>
      </div>

      <div className="grid grid-cols-12 gap-2 px-4 py-2 border-b border-border/50 text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-2">
        <div className="col-span-5 sm:col-span-4">Product</div>
        <div className="col-span-3 hidden sm:block">Status</div>
        <div className="col-span-3">Stock / DOS</div>
        <div className="col-span-4 sm:col-span-2 text-right">Fill %</div>
      </div>

      <div className="space-y-2.5 flex-1 overflow-y-auto pr-1">
        {skus.map((sku, i) => (
          <div
            key={i}
            className="grid grid-cols-12 gap-2 px-3 sm:px-4 py-2.5 rounded-md border border-border/50 bg-muted/20 items-center"
          >
            <div className="col-span-5 sm:col-span-4 flex items-center gap-2.5 min-w-0">
              <span className={`w-2 h-2 rounded-full ${sku.dotClass} shrink-0`} />
              <span className="text-xs sm:text-sm font-semibold truncate">{sku.name}</span>
            </div>

            <div className="col-span-3 hidden sm:flex items-center">
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${sku.textClass}`}>
                {sku.status}
              </span>
            </div>

            <div className="col-span-3 flex flex-col justify-center tabular-nums">
              <span className="text-xs sm:text-sm font-bold">
                {sku.stock.toLocaleString()}{' '}
                <span className="text-[10px] text-muted-foreground font-medium">/ {sku.max}</span>
              </span>
              <span className="text-[10px] font-mono text-muted-foreground">{sku.dos}</span>
            </div>

            <div className="col-span-4 sm:col-span-2 flex flex-col justify-center gap-1.5">
              <div className="flex justify-end items-center text-[10px] font-bold tabular-nums">
                <span className={sku.status === 'Reorder Alert' ? 'text-red-500' : 'text-muted-foreground'}>
                  {Math.round((sku.stock / sku.max) * 100)}%
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-border overflow-hidden">
                <motion.div
                  className={`h-full rounded-full bg-gradient-to-r ${sku.barClass}`}
                  initial={{ width: 0 }}
                  animate={{ width: `${(sku.stock / sku.max) * 100}%` }}
                  transition={{ delay: i * 0.05 + 0.15, duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

const VisualPromotion = () => {
  const scenarios = [
    {
      label: 'Scenario A (Control)',
      title: '20% Off Storewide',
      volLift: 45,
      convLift: 12,
      margin: -12,
      cac: 18,
      volBar: 'from-slate-400 to-slate-500',
      marginBar: 'from-red-500 to-rose-400',
      isWinner: false,
    },
    {
      label: 'Scenario B (Variant)',
      title: 'BOGO 50% Off (Select SKUs)',
      volLift: 68,
      convLift: 24,
      margin: 4,
      cac: 12,
      volBar: 'from-blue-600 to-cyan-500',
      marginBar: 'from-emerald-500 to-teal-400',
      isWinner: true,
    },
  ];

  return (
    <div className="w-full h-full flex flex-col p-4 sm:p-6 bg-card border border-border/80 rounded-lg shadow-[0_8px_32px_rgba(0,0,0,0.10)] overflow-hidden relative">
      <div className="flex justify-between items-center mb-5">
        <div className="flex items-center gap-2">
          <Percent className="w-5 h-5 text-blue-600 dark:text-blue-400" />
          <span className="font-bold text-sm sm:text-base">A/B Promo Simulator</span>
        </div>
        <span className="text-[10px] sm:text-xs bg-blue-500/10 text-blue-600 dark:text-blue-400 px-2.5 py-1 rounded-md font-semibold border border-blue-500/20">
          2 Variants Tested
        </span>
      </div>

      <div className="flex flex-col gap-4 flex-1">
        {scenarios.map((s, i) => (
          <div
            key={i}
            className={cn(
              'flex-1 rounded-md border p-4 sm:p-5 relative flex flex-col justify-center transition-colors',
              s.isWinner
                ? 'border-blue-500/45 bg-blue-500/[0.04]'
                : 'border-border/60 bg-muted/20'
            )}
          >
            {s.isWinner && (
              <div className="absolute top-0 right-4 bg-gradient-to-r from-blue-600 to-sky-500 text-white text-[9px] sm:text-[10px] font-bold px-3 py-1 rounded-b-md shadow-sm flex items-center gap-1">
                <Zap className="w-3 h-3 fill-white" /> RECOMMENDED
              </div>
            )}

            <div className="text-[10px] sm:text-xs font-mono font-semibold text-muted-foreground mb-1">
              {s.label}
            </div>
            <div className={cn('font-extrabold text-base sm:text-lg mb-4', s.isWinner && 'text-blue-600 dark:text-blue-400')}>
              {s.title}
            </div>

            <div className="grid grid-cols-2 gap-x-6 gap-y-4">
              <div className="space-y-3">
                <div>
                  <div className="flex justify-between text-[10px] sm:text-xs font-semibold mb-1.5 tabular-nums">
                    <span className="text-muted-foreground">Volume Lift</span>
                    <span className="text-blue-600 dark:text-blue-400">+{s.volLift}%</span>
                  </div>
                  <div className="w-full h-1.5 sm:h-2 rounded-full bg-border overflow-hidden">
                    <motion.div
                      className={`h-full rounded-full bg-gradient-to-r ${s.volBar}`}
                      initial={{ width: 0 }}
                      animate={{ width: `${s.volLift}%` }}
                      transition={{ delay: i * 0.1 + 0.15, duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                    />
                  </div>
                </div>
                <div className="flex justify-between items-center border-t border-border/40 pt-2 tabular-nums">
                  <span className="text-[10px] font-bold text-muted-foreground uppercase">Conv. Rate</span>
                  <span className="text-xs sm:text-sm font-bold">+{s.convLift}%</span>
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <div className="flex justify-between text-[10px] sm:text-xs font-semibold mb-1.5 tabular-nums">
                    <span className="text-muted-foreground">Margin Impact</span>
                    <span className={s.margin >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-500'}>
                      {s.margin >= 0 ? '+' : ''}{s.margin}%
                    </span>
                  </div>
                  <div className="w-full h-1.5 sm:h-2 rounded-full bg-border overflow-hidden">
                    <motion.div
                      className={`h-full rounded-full bg-gradient-to-r ${s.marginBar}`}
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.abs(s.margin) * 4}%` }}
                      transition={{ delay: i * 0.1 + 0.25, duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                    />
                  </div>
                </div>
                <div className="flex justify-between items-center border-t border-border/40 pt-2 tabular-nums">
                  <span className="text-[10px] font-bold text-muted-foreground uppercase">Est. CAC</span>
                  <span className="text-xs sm:text-sm font-bold">${s.cac}.00</span>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-4 rounded-md border border-blue-500/25 bg-blue-500/10 px-4 sm:px-5 py-3 flex justify-between items-center tabular-nums">
        <span className="text-xs sm:text-sm font-bold text-blue-700 dark:text-blue-300">
          Net Revenue Delta (Est. 30 Days)
        </span>
        <span className="text-base sm:text-lg font-black text-blue-600 dark:text-blue-400">
          +$24,850
        </span>
      </div>
    </div>
  );
};

const VISUALS = [
  <VisualForecasting key="forecasting" />,
  <VisualInventory key="inventory" />,
  <VisualPromotion key="promotion" />,
];

// Bidirectional slide variants (adapts cleanly to scrolling down vs scrolling up)
const textVariants = {
  enter: (dir: number) => ({ opacity: 0, y: dir >= 0 ? 18 : -18 }),
  center: { opacity: 1, y: 0 },
  exit: (dir: number) => ({ opacity: 0, y: dir >= 0 ? -16 : 16 }),
};

const visualVariants = {
  enter: (dir: number) => ({ opacity: 0, scale: 0.98, y: dir >= 0 ? 18 : -18 }),
  center: { opacity: 1, scale: 1, y: 0 },
  exit: (dir: number) => ({ opacity: 0, scale: 0.98, y: dir >= 0 ? -16 : 16 }),
};

// ─── Main section ─────────────────────────────────────────────────────────────

export function StickyFeatures() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<{ index: number; direction: number }>({
    index: 0,
    direction: 1,
  });

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start start', 'end end'],
  });

  useMotionValueEvent(scrollYProgress, 'change', (v) => {
    const nextIdx = Math.min(features.length - 1, Math.max(0, Math.floor(v * features.length)));
    setState((prev) => {
      if (prev.index === nextIdx) return prev;
      return { index: nextIdx, direction: nextIdx > prev.index ? 1 : -1 };
    });
  });

  const scrollToFeature = (idx: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const sectionTop = window.scrollY + rect.top;
    const scrollable = el.offsetHeight - window.innerHeight;
    const targetY = sectionTop + (idx / features.length) * scrollable + 20;
    window.scrollTo({ top: targetY, behavior: 'smooth' });
  };

  const feat = features[state.index];

  return (
    <section
      id="features"
      ref={containerRef}
      style={{ height: `${features.length * 100}vh` }}
      className="relative"
    >
      <div className="sticky top-14 h-[calc(100vh-3.5rem)] overflow-hidden flex flex-col">
        <div className="h-full flex flex-col lg:flex-row pt-10 lg:pt-0 pb-14 lg:pb-0">
          {/* LEFT — Text panel */}
          <div className="w-full lg:w-[45%] flex items-center justify-center pl-12 pr-6 md:pl-16 md:pr-12 lg:pl-24 lg:pr-14 relative overflow-visible flex-shrink-0 mb-4 lg:mb-0">
            {/* Clickable Side Timeline Navigator */}
            <div className="absolute left-4 lg:left-10 top-1/2 -translate-y-1/2 flex flex-col items-center gap-2.5">
              {features.map((f, i) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => scrollToFeature(i)}
                  aria-label={`Jump to ${f.title.replace('\n', ' ')}`}
                  className={cn(
                    'w-1.5 rounded-full transition-all duration-300 cursor-pointer',
                    i === state.index
                      ? 'h-8 bg-blue-500 shadow-[0_0_12px_rgba(59,130,246,0.55)]'
                      : 'h-2.5 bg-border/60 hover:bg-muted-foreground/50'
                  )}
                />
              ))}
            </div>

            <AnimatePresence mode="wait" custom={state.direction}>
              <motion.div
                key={feat.id}
                custom={state.direction}
                variants={textVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                className="flex flex-col max-w-lg w-full"
              >
                <div className="text-[11px] font-mono font-bold text-muted-foreground/70 uppercase tracking-[0.2em] mb-4 sm:mb-5">
                  {String(state.index + 1).padStart(2, '0')} / {String(features.length).padStart(2, '0')}
                </div>
                <div
                  className={`w-12 h-12 sm:w-14 sm:h-14 rounded-lg flex items-center justify-center mb-5 sm:mb-7 border border-blue-500/20 bg-gradient-to-br ${feat.accentFrom} ${feat.accentTo} shadow-sm`}
                >
                  <feat.icon className={`h-6 w-6 sm:h-7 sm:w-7 ${feat.iconColor}`} />
                </div>
                <h3 className="text-3xl sm:text-4xl lg:text-5xl font-black font-headline mb-4 sm:mb-5 tracking-tight leading-[1.08] whitespace-pre-line">
                  {feat.title}
                </h3>
                <p className="text-sm sm:text-base lg:text-lg text-muted-foreground leading-relaxed">
                  {feat.description}
                </p>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* RIGHT — Visual panel */}
          <div className="w-full lg:w-[55%] flex items-center justify-center px-4 sm:px-10 lg:px-12 xl:px-16 relative overflow-hidden flex-1 pb-8 lg:pb-0">
            <div className="w-full h-full max-h-[450px] lg:max-h-[580px] max-w-[500px] lg:max-w-[700px] mx-auto flex flex-col justify-center">
              <AnimatePresence mode="wait" custom={state.direction}>
                <motion.div
                  key={feat.id + '-visual'}
                  custom={state.direction}
                  variants={visualVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                  className="w-full aspect-[4/5] sm:aspect-[4/3] lg:aspect-[16/11]"
                >
                  {VISUALS[state.index]}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>

        {/* Bottom scroll hint */}
        <div className="absolute bottom-5 left-1/2 -translate-x-1/2 text-[11px] text-muted-foreground/45 tracking-wide font-medium">
          {state.index < features.length - 1 ? 'Scroll to explore' : 'Continue ↓'}
        </div>
      </div>
    </section>
  );
}
