'use client';

import React, { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  BarChart3,
  ShieldCheck,
  FileSpreadsheet,
  Webhook,
  RefreshCw,
  BadgePercent,
} from 'lucide-react';
import { cn } from '@/lib/utils';

// --- PIXEL-PERFECT ANIMATED SVG GRAPHICS ---

const DashboardGraphic = () => (
  <svg
    className="absolute -bottom-3 -right-3 w-[15.5rem] h-[15.5rem] pointer-events-none"
    viewBox="0 0 200 200"
    fill="none"
  >
    <defs>
      <linearGradient id="bento-chart-grad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.35" />
        <stop offset="100%" stopColor="#3B82F6" stopOpacity="0" />
      </linearGradient>
    </defs>

    {/* Subtle Coordinate Grid */}
    <g stroke="#3B82F6" strokeWidth="0.5" opacity="0.12">
      {[...Array(11)].map((_, i) => (
        <path key={`h-${i}`} d={`M20 ${40 + i * 14} H190`} />
      ))}
      {[...Array(12)].map((_, i) => (
        <path key={`v-${i}`} d={`M${20 + i * 15} 40 V184`} />
      ))}
    </g>

    {/* Lowered Dashboard Card (Never overlaps top-left text) */}
    <motion.g
      initial={{ y: 4 }}
      variants={{
        hover: {
          y: -2,
          transition: { duration: 0.3, ease: [0.22, 1, 0.36, 1] },
        },
      }}
    >
      <rect
        x="24"
        y="56"
        width="160"
        height="120"
        rx="10"
        className="fill-background/95"
        stroke="#3B82F6"
        strokeWidth="1"
        strokeOpacity="0.35"
      />

      {/* Panel Header Pills */}
      <rect x="38" y="70" width="44" height="6" rx="3" fill="#3B82F6" opacity="0.65" />
      <rect x="140" y="70" width="30" height="6" rx="3" className="fill-muted-foreground" opacity="0.28" />

      {/* Baseline */}
      <line x1="36" y1="158" x2="172" y2="158" stroke="#3B82F6" strokeOpacity="0.2" strokeWidth="1" />

      {/* Area Fill */}
      <motion.path
        d="M 38 150 C 58 150, 68 132, 88 136 C 108 140, 120 100, 142 108 C 154 112, 160 88, 168 86 V 158 H 38 Z"
        fill="url(#bento-chart-grad)"
        initial={{ opacity: 0.6 }}
        variants={{ hover: { opacity: 0.95, transition: { duration: 0.3 } } }}
      />

      {/* Smooth Revenue Spline (Steady & well inside panel bounds) */}
      <path
        d="M 38 150 C 58 150, 68 132, 88 136 C 108 140, 120 100, 142 108 C 154 112, 160 88, 168 86"
        stroke="#3B82F6"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />

      {/* Steady Data Nodes inside chart bounds */}
      <circle cx="142" cy="108" r="3.5" className="fill-background" stroke="#3B82F6" strokeWidth="2" />
      <circle cx="168" cy="86" r="4" fill="#3B82F6" stroke="#fff" strokeWidth="1.5" />
    </motion.g>
  </svg>
);

const AlertsGraphic = () => (
  <svg
    className="absolute -bottom-3 -right-3 w-56 h-56 pointer-events-none"
    viewBox="0 0 200 200"
    fill="none"
  >
    <defs>
      <radialGradient id="bento-alert-glow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.32" />
        <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="bento-radar-sweep" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.28" />
        <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
      </linearGradient>
    </defs>

    {/* Centered at (108, 108) so all rotations pivot strictly around (0, 0) */}
    <g transform="translate(108, 108)">
      {/* Concentric Radar Rings */}
      {[28, 52, 76].map((r, i) => (
        <circle key={i} cx="0" cy="0" r={r} stroke="#F59E0B" strokeWidth="1" opacity="0.18" />
      ))}
      <path d="M0 -78 V78 M-78 0 H78" stroke="#F59E0B" strokeWidth="1" opacity="0.12" />

      {/* Radar Sweep Sector rotating strictly around (0, 0) */}
      <motion.g
        initial={{ opacity: 0.4 }}
        variants={{ hover: { opacity: 0.9, transition: { duration: 0.3 } } }}
      >
        <motion.g
          animate={{ rotate: 360 }}
          transition={{ duration: 6, repeat: Infinity, ease: 'linear' }}
          style={{ transformOrigin: '50% 50%' }}
        >
          {/* Symmetric invisible circle forces fill-box center to exact (0, 0) */}
          <circle cx="0" cy="0" r="76" fill="none" stroke="none" />
          <path d="M0 0 L0 -76 A76 76 0 0 1 76 0 Z" fill="url(#bento-radar-sweep)" />
          <line x1="0" y1="0" x2="0" y2="-76" stroke="#F59E0B" strokeWidth="1.2" strokeOpacity="0.5" />
        </motion.g>
      </motion.g>

      {/* Calm Central Glow & Stationary Bell Icon */}
      <circle cx="0" cy="0" r="24" fill="url(#bento-alert-glow)" />
      <g
        stroke="#F59E0B"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      >
        <path d="M0 -13 C-5 -13 -8 -10 -8 -5 V6 C-8 9 -10 11 -12 13 H12 C10 11 8 9 8 6 V-5 C8 -10 5 -13 0 -13 Z" />
        <path d="M-3 16 C-3 17.5 -1.5 19 0 19 C1.5 19 3 17.5 3 16" />
      </g>

      {/* Steady Anomaly Indicators */}
      <circle cx="34" cy="-42" r="3.5" fill="#EF4444" opacity="0.85" />
      <circle cx="34" cy="-42" r="7" stroke="#EF4444" strokeWidth="1" opacity="0.3" />

      <circle cx="-44" cy="30" r="3.5" fill="#EF4444" opacity="0.85" />
      <circle cx="-44" cy="30" r="7" stroke="#EF4444" strokeWidth="1" opacity="0.3" />
    </g>
  </svg>
);

const APIGraphic = () => {
  // Compact vertical-biased topology kept cleanly on the right side (x: 54..174)
  const hubX = 114;
  const hubY = 112;
  const paths = [
    `M ${hubX} ${hubY} C ${hubX} 68, 66 76, 56 48`,
    `M ${hubX} ${hubY} C ${hubX} 68, 162 76, 172 48`,
    `M ${hubX} ${hubY} C ${hubX} 156, 66 148, 56 176`,
    `M ${hubX} ${hubY} C ${hubX} 156, 162 148, 172 176`,
  ];
  const nodes = [
    { cx: 56, cy: 48 },
    { cx: 172, cy: 48 },
    { cx: 56, cy: 176 },
    { cx: 172, cy: 176 },
  ];

  return (
    <svg
      className="absolute -bottom-3 -right-2 w-48 h-56 pointer-events-none"
      viewBox="0 0 200 210"
      fill="none"
    >
      {/* Symmetric Vertical-Oriented Bus */}
      {paths.map((d, i) => (
        <path key={i} d={d} stroke="#8B5CF6" strokeWidth="1.5" opacity="0.24" fill="none" />
      ))}

      {/* Smooth Outbound Packets (Core → Endpoints) */}
      {paths.map((d, i) => (
        <motion.path
          key={`pkt-${i}`}
          d={d}
          stroke="#A78BFA"
          strokeWidth="2.2"
          strokeLinecap="round"
          fill="none"
          strokeDasharray="10 130"
          initial={{ strokeDashoffset: 0, opacity: 0.6 }}
          animate={{ strokeDashoffset: [0, -140] }}
          variants={{ hover: { opacity: 1 } }}
          transition={{ duration: 2, repeat: Infinity, ease: 'linear', delay: i * 0.3 }}
        />
      ))}

      {/* Steady Outer Endpoint Nodes (Zero drifting/scaling) */}
      {nodes.map((n, i) => (
        <g key={i}>
          <circle cx={n.cx} cy={n.cy} r="6.5" stroke="#8B5CF6" strokeWidth="1.5" className="fill-background" />
          <circle cx={n.cx} cy={n.cy} r="2.5" fill="#A78BFA" />
        </g>
      ))}

      {/* Steady Central API Hub */}
      <circle cx={hubX} cy={hubY} r="16" className="fill-background" stroke="#8B5CF6" strokeWidth="2.5" />
      <circle cx={hubX} cy={hubY} r="6" fill="#8B5CF6" />
    </svg>
  );
};

const PromoGraphic = () => (
  <svg
    className="absolute -bottom-3 -right-3 w-56 h-56 pointer-events-none"
    viewBox="0 0 200 200"
    fill="none"
  >
    <defs>
      <linearGradient id="bento-promo-grad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#10B981" stopOpacity="0.38" />
        <stop offset="100%" stopColor="#10B981" stopOpacity="0" />
      </linearGradient>
    </defs>

    {/* Baseline Reference (No Promo) */}
    <path
      d="M22 148 H178"
      stroke="#10B981"
      strokeWidth="1.5"
      strokeDasharray="4 4"
      opacity="0.35"
      fill="none"
    />

    {/* Promo Lift Curve & Fill */}
    <motion.g
      initial={{ opacity: 0.78 }}
      variants={{ hover: { opacity: 1, transition: { duration: 0.3 } } }}
    >
      <path
        d="M22 148 C 58 148, 72 136, 90 100 C 108 58, 128 58, 148 96 C 160 120, 168 144, 178 148 V 172 H 22 Z"
        fill="url(#bento-promo-grad)"
      />
      <motion.path
        d="M22 148 C 58 148, 72 136, 90 100 C 108 58, 128 58, 148 96 C 160 120, 168 144, 178 148"
        stroke="#10B981"
        strokeWidth="2.5"
        strokeLinecap="round"
        fill="none"
        initial={{ pathLength: 1 }}
        variants={{
          hover: {
            pathLength: [0.2, 1],
            transition: { duration: 0.85, ease: [0.22, 1, 0.36, 1] },
          },
        }}
      />

      {/* Peak Indicator Dot + Callout Stem */}
      <line x1="118" y1="48" x2="118" y2="66" stroke="#10B981" strokeWidth="1.5" strokeDasharray="2.5 2.5" opacity="0.65" />
      <circle cx="118" cy="68" r="4" fill="#10B981" stroke="#fff" strokeWidth="1.5" />

      {/* Floating Promo Badge */}
      <motion.g
        variants={{
          hover: {
            y: -3,
            transition: { duration: 0.3, ease: [0.22, 1, 0.36, 1] },
          },
        }}
      >
        <rect
          x="90"
          y="26"
          width="56"
          height="22"
          rx="6"
          className="fill-background"
          stroke="#10B981"
          strokeWidth="1.5"
        />
        <text
          x="118"
          y="40"
          fill="#10B981"
          fontSize="9"
          fontWeight="700"
          textAnchor="middle"
          letterSpacing="0.8"
        >
          +38% LIFT
        </text>
      </motion.g>
    </motion.g>
  </svg>
);

const SecurityGraphic = () => (
  <svg
    className="absolute -bottom-3 -right-3 w-56 h-56 pointer-events-none"
    viewBox="0 0 200 200"
    fill="none"
  >
    <defs>
      <clipPath id="bento-shield-clip">
        <path d="M 0 -52 L 36 -38 V 2 C 36 28, 18 48, 0 60 C -18 48, -36 28, -36 2 V -38 Z" />
      </clipPath>
    </defs>

    {/* Entire Assembly Centered at (108, 106) so both rings spin around exact center (0, 0) */}
    <g transform="translate(108, 106)">
      {/* Inner & Outer Precision Rings */}
      <motion.g
        animate={{ rotate: 360 }}
        transition={{ duration: 24, repeat: Infinity, ease: 'linear' }}
      >
        <circle cx="0" cy="0" r="60" stroke="#64748B" strokeWidth="1.2" strokeDasharray="4 8" opacity="0.35" fill="none" />
      </motion.g>
      <motion.g
        animate={{ rotate: -360 }}
        transition={{ duration: 32, repeat: Infinity, ease: 'linear' }}
      >
        <circle cx="0" cy="0" r="74" stroke="#64748B" strokeWidth="1" strokeDasharray="8 14" opacity="0.24" fill="none" />
      </motion.g>

      {/* Double-Contour Shield */}
      <motion.path
        d="M 0 -52 L 36 -38 V 2 C 36 28, 18 48, 0 60 C -18 48, -36 28, -36 2 V -38 Z"
        stroke="#64748B"
        strokeWidth="2"
        fill="rgba(100,116,139,0.08)"
        initial={{ opacity: 0.78 }}
        variants={{ hover: { opacity: 1, stroke: '#94A3B8', transition: { duration: 0.3 } } }}
      />
      <path
        d="M 0 -44 L 29 -32 V 1 C 29 22, 14 39, 0 49 C -14 39, -29 22, -29 1 V -32 Z"
        stroke="#64748B"
        strokeWidth="1"
        strokeOpacity="0.25"
        fill="none"
      />

      {/* Bounded Laser Scan Clipped Inside Shield */}
      <g clipPath="url(#bento-shield-clip)">
        <motion.rect
          x="-36"
          y="-48"
          width="72"
          height="2"
          fill="#3B82F6"
          initial={{ opacity: 0 }}
          variants={{
            hover: {
              y: [0, 102, 0],
              opacity: [0, 0.9, 0.9, 0],
              transition: { duration: 2.2, repeat: Infinity, ease: 'easeInOut' },
            },
          }}
        />
      </g>

      {/* Stationary Lock Core */}
      <g>
        <rect x="-13" y="-10" width="26" height="20" rx="4" className="fill-background" stroke="#94A3B8" strokeWidth="1.8" />
        <path d="M -8 -10 V -18 A 8 8 0 0 1 8 -18 V -10" stroke="#94A3B8" strokeWidth="1.8" fill="none" />
        <circle cx="0" cy="0" r="2.2" fill="#94A3B8" />
      </g>
    </g>
  </svg>
);

const ExportsGraphic = () => (
  <svg
    className="absolute -bottom-3 -right-3 w-56 h-56 pointer-events-none"
    viewBox="0 0 200 200"
    fill="none"
  >
    {/* Structured Spreadsheet Grid */}
    <g stroke="#EC4899" strokeWidth="1.2" opacity="0.28" fill="none">
      <rect x="46" y="44" width="108" height="92" rx="6" className="fill-background/85" />
      <path d="M46 68 H154 M46 92 H154 M46 116 H154" strokeWidth="1" />
      <path d="M82 44 V136 M118 44 V136" strokeWidth="1" />
    </g>

    {/* Data Cells (Smoothly brighten on hover without abrupt flicker) */}
    {[0, 1, 2].map((row) => (
      <motion.g
        key={row}
        initial={{ opacity: 0.72 }}
        variants={{
          hover: {
            opacity: 1,
            transition: { duration: 0.3, delay: row * 0.06 },
          },
        }}
      >
        <rect x="51" y={49 + row * 24} width="26" height="14" rx="2.5" fill="#EC4899" opacity="0.7" />
        <rect x="87" y={49 + row * 24} width="26" height="14" rx="2.5" fill="#EC4899" opacity="0.45" />
        <rect x="123" y={49 + row * 24} width="26" height="14" rx="2.5" fill="#EC4899" opacity="0.25" />
      </motion.g>
    ))}

    {/* Download Action Badge */}
    <g>
      <circle
        cx="100"
        cy="136"
        r="20"
        className="fill-background"
        stroke="#EC4899"
        strokeWidth="2"
      />
      <motion.path
        d="M100 126 V141 M93 135 L100 141 L107 135"
        fill="none"
        stroke="#EC4899"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        variants={{
          hover: {
            y: [0, 2.5, 0],
            transition: { duration: 1.1, repeat: Infinity, ease: 'easeInOut' },
          },
        }}
      />
      <path d="M92 146 H108" fill="none" stroke="#EC4899" strokeWidth="2.2" strokeLinecap="round" />
    </g>
  </svg>
);

const SVGs: Record<string, React.FC> = {
  dashboard: DashboardGraphic,
  alerts: AlertsGraphic,
  api: APIGraphic,
  promo: PromoGraphic,
  compliance: SecurityGraphic,
  exports: ExportsGraphic,
};

// --- DATA ---

const cards = [
  {
    id: 'dashboard',
    icon: BarChart3,
    title: 'Unified dashboard',
    desc: 'Every KPI your ops team needs — forecasts, inventory health, and promo performance — in one clean view.',
    iconClass: 'bg-blue-500/10 border-blue-500/20 text-blue-600 dark:text-blue-400',
  },
  {
    id: 'alerts',
    icon: RefreshCw,
    title: 'Smart alerts',
    desc: 'Get notified before stockouts happen, not after.',
    iconClass: 'bg-amber-500/10 border-amber-500/20 text-amber-600 dark:text-amber-400',
  },
  {
    id: 'api',
    icon: Webhook,
    title: 'FastAPI ML endpoints',
    desc: 'Run Prophet, XGBoost, SARIMAX, and Croston SBA via typed REST endpoints.',
    iconClass: 'bg-violet-500/10 border-violet-500/20 text-violet-600 dark:text-violet-400',
  },
  {
    id: 'promo',
    icon: BadgePercent,
    title: 'Promotion intelligence',
    desc: 'Plan margin-safe promotions. See break-even lift and profit impact before you launch.',
    iconClass: 'bg-emerald-500/10 border-emerald-500/20 text-emerald-600 dark:text-emerald-400',
  },
  {
    id: 'compliance',
    icon: ShieldCheck,
    title: 'Browser-first security',
    desc: 'Datasets stay local in your browser by default, paired with TLS encryption and Firebase Auth.',
    iconClass: 'bg-slate-500/10 border-slate-500/25 text-slate-600 dark:text-slate-300',
  },
  {
    id: 'exports',
    icon: FileSpreadsheet,
    title: 'Custom exports',
    desc: 'Export multi-page A4 executive PDFs, CSV forecasts, and structured JSON bundles.',
    iconClass: 'bg-pink-500/10 border-pink-500/20 text-pink-600 dark:text-pink-400',
  },
] as const;

// --- BENTO CARD COMPONENT (With Mouse Spotlight) ---

function BentoCard({ card, index }: { card: (typeof cards)[number]; index: number }) {
  const [mousePosition, setMousePosition] = useState({ x: 0, y: 0 });
  const cardRef = useRef<HTMLDivElement>(null);
  const Graphic = SVGs[card.id];

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    setMousePosition({ x: e.clientX - rect.left, y: e.clientY - rect.top });
  };

  return (
    <motion.div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      initial="initial"
      whileInView="animate"
      viewport={{ once: true, margin: '-60px' }}
      whileHover="hover"
      variants={{
        initial: { opacity: 0, y: 20 },
        animate: { opacity: 1, y: 0, transition: { duration: 0.45, delay: index * 0.06 } },
        hover: { y: -2, transition: { duration: 0.25, ease: [0.22, 1, 0.36, 1] } },
      }}
      className="group relative flex flex-col justify-start p-7 rounded-lg border border-border/80 bg-card text-card-foreground overflow-hidden cursor-default transition-shadow hover:shadow-lg hover:border-border"
    >
      {/* Mouse Spotlight Glow */}
      <div
        aria-hidden
        className="pointer-events-none absolute -inset-px rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300 z-10"
        style={{
          background: `radial-gradient(380px circle at ${mousePosition.x}px ${mousePosition.y}px, rgba(148,163,184,0.08), transparent 45%)`,
        }}
      />

      {/* Animated SVG Graphic */}
      <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
        {Graphic && <Graphic />}
      </div>

      {/* Content (Top-left aligned, kept clear of bottom-right SVG) */}
      <div className="relative z-20 pointer-events-none max-w-[68%]">
        <div
          className={cn(
            'w-9 h-9 rounded-md border flex items-center justify-center mb-4 transition-transform duration-300 group-hover:scale-105 shadow-sm',
            card.iconClass
          )}
        >
          <card.icon className="w-4 h-4" />
        </div>
        <h3 className="text-base font-bold font-headline mb-1.5 text-foreground">{card.title}</h3>
        <p className="text-sm text-muted-foreground leading-relaxed">{card.desc}</p>
      </div>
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
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 auto-rows-[310px] relative z-10">
          {cards.map((card, i) => (
            <BentoCard key={card.id} card={card} index={i} />
          ))}
        </div>
      </div>
    </section>
  );
}
