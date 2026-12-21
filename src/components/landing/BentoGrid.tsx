'use client';

import React, { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  BadgePercent,
  BarChart3,
  CheckCircle2,
  FileJson,
  FileSpreadsheet,
  FileText,
  Lock,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
  Webhook,
} from 'lucide-react';
import { cn } from '@/lib/utils';

// --- CRISP VISUAL STAGES (Always-visible, theme-aware, subtle micro-motion) ---

const DashboardStage = () => (
  <div className="w-full rounded-md border border-border/70 bg-background/80 p-3 space-y-2.5">
    <div className="flex items-center justify-between text-[11px]">
      <span className="font-medium text-muted-foreground">Revenue &amp; Forecast</span>
      <span className="inline-flex items-center gap-1 font-semibold text-blue-600 dark:text-blue-400 tabular-nums">
        <TrendingUp className="h-3 w-3" />
        +24.8%
      </span>
    </div>
    <svg className="w-full h-16 overflow-visible" viewBox="0 0 220 56" fill="none">
      <defs>
        <linearGradient id="bento-dash-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#3B82F6" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path
        d="M0 46 C 28 44, 42 36, 70 38 C 98 40, 118 22, 148 26 C 174 29, 194 12, 220 8 V 56 H 0 Z"
        fill="url(#bento-dash-fill)"
      />
      <motion.path
        d="M0 46 C 28 44, 42 36, 70 38 C 98 40, 118 22, 148 26 C 174 29, 194 12, 220 8"
        stroke="#3B82F6"
        strokeWidth="2"
        strokeLinecap="round"
        initial={{ pathLength: 0.35, opacity: 0.7 }}
        whileInView={{ pathLength: 1, opacity: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
      />
      <circle cx="220" cy="8" r="3.5" fill="#3B82F6" />
    </svg>
    <div className="grid grid-cols-2 gap-2 pt-0.5 text-[11px] font-mono">
      <div className="rounded-sm bg-muted/40 px-2 py-1 text-muted-foreground">
        WMAPE <span className="text-foreground font-semibold">4.2%</span>
      </div>
      <div className="rounded-sm bg-muted/40 px-2 py-1 text-muted-foreground text-right">
        Cover <span className="text-foreground font-semibold">30d</span>
      </div>
    </div>
  </div>
);

const AlertsStage = () => (
  <div className="w-full rounded-md border border-border/70 bg-background/80 p-3 space-y-2">
    <div className="flex items-center justify-between rounded-sm border border-amber-500/25 bg-amber-500/10 px-2.5 py-2 text-xs">
      <div className="flex items-center gap-2 min-w-0">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
        <span className="truncate font-medium text-foreground">SKU-104 · Low Stock</span>
      </div>
      <span className="shrink-0 font-mono text-[11px] font-semibold text-amber-600 dark:text-amber-400 tabular-nums">
        4d left
      </span>
    </div>
    <div className="flex items-center justify-between rounded-sm border border-border/60 bg-muted/30 px-2.5 py-2 text-xs">
      <div className="flex items-center gap-2 min-w-0">
        <span className="h-2 w-2 rounded-full bg-emerald-500 shrink-0 animate-pulse" />
        <span className="truncate font-medium text-foreground">SKU-209 · Reorder Ready</span>
      </div>
      <span className="shrink-0 font-mono text-[11px] text-muted-foreground tabular-nums">
        +180 units
      </span>
    </div>
  </div>
);

const ApiStage = () => (
  <div className="w-full rounded-md border border-border/70 bg-background/80 p-3 space-y-2 font-mono text-[11px]">
    <div className="flex items-center justify-between border-b border-border/50 pb-2">
      <div className="flex items-center gap-1.5">
        <span className="rounded-sm bg-violet-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-violet-600 dark:text-violet-400">
          POST
        </span>
        <span className="text-foreground font-medium">/forecast</span>
      </div>
      <span className="inline-flex items-center gap-1 text-[10px] text-emerald-600 dark:text-emerald-400">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
        200 OK · 42ms
      </span>
    </div>
    <div className="space-y-1 text-muted-foreground leading-relaxed">
      <div>
        &#123; <span className="text-foreground">&quot;model&quot;</span>:{' '}
        <span className="text-violet-600 dark:text-violet-400">&quot;prophet&quot;</span>,
      </div>
      <div className="pl-3">
        <span className="text-foreground">&quot;wmape&quot;</span>:{' '}
        <span className="text-emerald-600 dark:text-emerald-400">0.042</span>,{' '}
        <span className="text-foreground">&quot;interval&quot;</span>: &quot;P10-P90&quot; &#125;
      </div>
    </div>
  </div>
);

const PromoStage = () => (
  <div className="w-full rounded-md border border-border/70 bg-background/80 p-3 space-y-2.5">
    <div className="flex items-center justify-between text-xs">
      <span className="text-muted-foreground">15% Markdown · 14d</span>
      <span className="rounded-full bg-emerald-500/10 border border-emerald-500/25 px-2 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
        ROI 3.4x
      </span>
    </div>
    <div className="space-y-1">
      <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
        <motion.div
          className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400"
          initial={{ width: '40%' }}
          whileInView={{ width: '76%' }}
          viewport={{ once: true }}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
        />
      </div>
      <div className="flex justify-between text-[11px] font-mono text-muted-foreground tabular-nums">
        <span>Break-even +25%</span>
        <span className="text-emerald-600 dark:text-emerald-400 font-semibold">Proj. +38%</span>
      </div>
    </div>
  </div>
);

const SecurityStage = () => (
  <div className="w-full rounded-md border border-border/70 bg-background/80 p-3 grid grid-cols-2 gap-2 text-[11px]">
    {[
      'Browser-First Data',
      'TLS 1.3 Transit',
      'Firebase Auth',
      'CSP & HSTS',
    ].map((item) => (
      <div
        key={item}
        className="flex items-center gap-1.5 rounded-sm bg-muted/35 px-2 py-1.5 text-foreground/90"
      >
        <CheckCircle2 className="h-3 w-3 shrink-0 text-emerald-600 dark:text-emerald-400" />
        <span className="truncate font-medium">{item}</span>
      </div>
    ))}
  </div>
);

const ExportsStage = () => (
  <div className="w-full rounded-md border border-border/70 bg-background/80 p-3 space-y-1.5 text-xs">
    {[
      { icon: FileText, label: 'Executive_Report.pdf', tag: 'A4 PDF' },
      { icon: FileSpreadsheet, label: 'Forecast_P10_P90.csv', tag: 'CSV' },
      { icon: FileJson, label: 'Workspace_Bundle.json', tag: 'JSON' },
    ].map((file) => {
      const FileIcon = file.icon;
      return (
        <div
          key={file.label}
          className="flex items-center justify-between rounded-sm bg-muted/30 px-2.5 py-1.5 transition-colors group-hover:bg-muted/50"
        >
          <div className="flex items-center gap-2 min-w-0">
            <FileIcon className="h-3.5 w-3.5 shrink-0 text-pink-600 dark:text-pink-400" />
            <span className="truncate font-mono text-[11px] text-foreground">{file.label}</span>
          </div>
          <span className="shrink-0 text-[10px] font-medium text-muted-foreground">{file.tag}</span>
        </div>
      );
    })}
  </div>
);

const STAGES: Record<string, React.FC> = {
  dashboard: DashboardStage,
  alerts: AlertsStage,
  api: ApiStage,
  promo: PromoStage,
  compliance: SecurityStage,
  exports: ExportsStage,
};

// --- DATA ---

const cards = [
  {
    id: 'dashboard',
    icon: BarChart3,
    title: 'Unified dashboard',
    desc: 'Every KPI your ops team needs — revenue, customer insights, inventory health, and forecasts — in one view.',
    iconClass: 'bg-blue-500/10 border-blue-500/20 text-blue-600 dark:text-blue-400',
    hoverBorder: 'hover:border-blue-500/40',
  },
  {
    id: 'alerts',
    icon: RefreshCw,
    title: 'Smart alerts',
    desc: 'Surface low-stock SKUs, stockouts, and overstock thresholds automatically before revenue is lost.',
    iconClass: 'bg-amber-500/10 border-amber-500/20 text-amber-600 dark:text-amber-400',
    hoverBorder: 'hover:border-amber-500/40',
  },
  {
    id: 'api',
    icon: Webhook,
    title: 'FastAPI ML engine',
    desc: 'Run Prophet, XGBoost, SARIMAX, and Croston SBA via typed REST endpoints with conformal intervals.',
    iconClass: 'bg-violet-500/10 border-violet-500/20 text-violet-600 dark:text-violet-400',
    hoverBorder: 'hover:border-violet-500/40',
  },
  {
    id: 'promo',
    icon: BadgePercent,
    title: 'Promotion intelligence',
    desc: 'Model discount elasticity, break-even lift, and net contribution profit before launching campaigns.',
    iconClass: 'bg-emerald-500/10 border-emerald-500/20 text-emerald-600 dark:text-emerald-400',
    hoverBorder: 'hover:border-emerald-500/40',
  },
  {
    id: 'compliance',
    icon: ShieldCheck,
    title: 'Browser-first security',
    desc: 'Datasets stay local in your browser by default, paired with Firebase Auth and TLS-encrypted model runs.',
    iconClass: 'bg-slate-500/10 border-slate-500/25 text-slate-600 dark:text-slate-300',
    hoverBorder: 'hover:border-slate-500/40',
  },
  {
    id: 'exports',
    icon: FileSpreadsheet,
    title: 'Custom exports',
    desc: 'Generate multi-page A4 executive PDFs and structured CSV or JSON bundles in a single click.',
    iconClass: 'bg-pink-500/10 border-pink-500/20 text-pink-600 dark:text-pink-400',
    hoverBorder: 'hover:border-pink-500/40',
  },
] as const;

// --- BENTO CARD COMPONENT (With Mouse Spotlight) ---

function BentoCard({ card, index }: { card: (typeof cards)[number]; index: number }) {
  const [mousePosition, setMousePosition] = useState({ x: 0, y: 0 });
  const cardRef = useRef<HTMLDivElement>(null);
  const Stage = STAGES[card.id];

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    setMousePosition({ x: e.clientX - rect.left, y: e.clientY - rect.top });
  };

  return (
    <motion.div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.45, delay: index * 0.06, ease: [0.22, 1, 0.36, 1] }}
      className={cn(
        'group relative flex flex-col justify-between gap-5 p-6 rounded-lg border border-border/80 bg-card text-card-foreground overflow-hidden transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:shadow-lg',
        card.hoverBorder
      )}
    >
      {/* Mouse Spotlight Glow */}
      <div
        aria-hidden
        className="pointer-events-none absolute -inset-px rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300 z-10"
        style={{
          background: `radial-gradient(360px circle at ${mousePosition.x}px ${mousePosition.y}px, rgba(148,163,184,0.08), transparent 45%)`,
        }}
      />

      {/* Top Header + Copy */}
      <div className="relative z-20 space-y-3">
        <div className="flex items-center justify-between">
          <div
            className={cn(
              'flex h-9 w-9 items-center justify-center rounded-md border transition-transform duration-300 group-hover:scale-105',
              card.iconClass
            )}
          >
            <card.icon className="w-4 h-4" />
          </div>
          {card.id === 'compliance' && (
            <Lock className="h-3.5 w-3.5 text-muted-foreground/50" />
          )}
        </div>
        <div>
          <h3 className="text-base font-bold font-headline mb-1 text-foreground">{card.title}</h3>
          <p className="text-sm text-muted-foreground leading-relaxed">{card.desc}</p>
        </div>
      </div>

      {/* Bottom Visual Stage (Always Visible, Zero Overlap) */}
      <div className="relative z-20">{Stage && <Stage />}</div>
    </motion.div>
  );
}

// --- MAIN GRID COMPONENT ---

export function BentoGrid() {
  return (
    <section className="relative w-full py-24 bg-background overflow-hidden">
      <div className="w-full max-w-[1400px] mx-auto px-4 md:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="text-center mb-16 relative z-10"
        >
          <p className="text-[11px] uppercase tracking-[0.3em] text-primary font-semibold mb-5">
            Everything included
          </p>
          <h2 className="text-4xl md:text-5xl font-extrabold tracking-tighter font-headline leading-[1.06]">
            The full picture, in one place
          </h2>
        </motion.div>

        {/* Grid Layout (Uniform 3-column) */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 relative z-10">
          {cards.map((card, i) => (
            <BentoCard key={card.id} card={card} index={i} />
          ))}
        </div>
      </div>
    </section>
  );
}
