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
    className="absolute -bottom-6 -right-6 w-[17.5rem] h-[17.5rem] pointer-events-none"
    viewBox="0 0 200 200"
    fill="none"
  >
    <defs>
      <linearGradient id="bento-chart-grad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.38" />
        <stop offset="100%" stopColor="#3B82F6" stopOpacity="0" />
      </linearGradient>
    </defs>

    {/* Precision Subtle Coordinate Grid */}
    <g stroke="#3B82F6" strokeWidth="0.5" opacity="0.14">
      {[...Array(14)].map((_, i) => (
        <path key={`h-${i}`} d={`M0 ${i * 15} H200`} />
      ))}
      {[...Array(14)].map((_, i) => (
        <path key={`v-${i}`} d={`M${i * 15} 0 V200`} />
      ))}
    </g>

    {/* Floating Dashboard Panel (Visible at rest, lifts cleanly on hover) */}
    <motion.g
      initial={{ y: 6, opacity: 0.78 }}
      variants={{
        hover: {
          y: -4,
          opacity: 1,
          transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1] },
        },
      }}
    >
      <rect
        x="22"
        y="32"
        width="158"
        height="112"
        rx="10"
        className="fill-background/95"
        stroke="#3B82F6"
        strokeWidth="1"
        strokeOpacity="0.35"
      />

      {/* Panel Header Pills */}
      <rect x="36" y="46" width="42" height="6" rx="3" fill="#3B82F6" opacity="0.65" />
      <rect x="134" y="46" width="32" height="6" rx="3" className="fill-muted-foreground" opacity="0.28" />

      {/* Baseline & Axis Guides */}
      <line x1="32" y1="128" x2="168" y2="128" stroke="#3B82F6" strokeOpacity="0.2" strokeWidth="1" />

      {/* Area Fill */}
      <motion.path
        d="M 32 120 C 52 120, 62 100, 82 105 C 102 110, 114 64, 140 72 C 154 76, 160 44, 168 44 V 128 H 32 Z"
        fill="url(#bento-chart-grad)"
        initial={{ opacity: 0.55 }}
        variants={{ hover: { opacity: 0.95, transition: { duration: 0.35 } } }}
      />

      {/* Smooth Revenue Spline */}
      <motion.path
        d="M 32 120 C 52 120, 62 100, 82 105 C 102 110, 114 64, 140 72 C 154 76, 160 44, 168 44"
        stroke="#3B82F6"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
        initial={{ pathLength: 1 }}
        variants={{
          hover: {
            pathLength: [0.2, 1],
            transition: { duration: 0.9, ease: [0.22, 1, 0.36, 1] },
          },
        }}
      />

      {/* Midpoint & Peak Data Nodes */}
      <circle cx="140" cy="72" r="3.5" fill="#fff" stroke="#3B82F6" strokeWidth="1.5" />
      <motion.circle
        cx="168"
        cy="44"
        r="4.5"
        fill="#3B82F6"
        stroke="#fff"
        strokeWidth="2"
        variants={{
          hover: {
            scale: [1, 1.35, 1],
            transition: { duration: 1.2, repeat: Infinity, ease: 'easeInOut' },
          },
        }}
        style={{ transformOrigin: '168px 44px' }}
      />
    </motion.g>
  </svg>
);

const AlertsGraphic = () => (
  <svg
    className="absolute -bottom-6 -right-6 w-60 h-60 pointer-events-none"
    viewBox="0 0 200 200"
    fill="none"
  >
    <defs>
      <radialGradient id="bento-alert-glow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.45" />
        <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="bento-radar-sweep" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.32" />
        <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
      </linearGradient>
    </defs>

    {/* Concentric Radar Grid */}
    {[30, 56, 82].map((r, i) => (
      <circle key={i} cx="100" cy="100" r={r} stroke="#F59E0B" strokeWidth="1" opacity="0.16" />
    ))}
    <path d="M100 16 V184 M16 100 H184" stroke="#F59E0B" strokeWidth="1" opacity="0.1" />

    {/* Radar Sweep Sector (subtle at rest, intensifies on hover) */}
    <motion.g
      initial={{ opacity: 0.35 }}
      variants={{ hover: { opacity: 0.85, transition: { duration: 0.3 } } }}
    >
      <motion.g
        animate={{ rotate: 360 }}
        transition={{ duration: 5, repeat: Infinity, ease: 'linear' }}
        style={{ transformOrigin: '100px 100px' }}
      >
        <path d="M100 100 L100 18 A82 82 0 0 1 182 100 Z" fill="url(#bento-radar-sweep)" />
        <line x1="100" y1="100" x2="100" y2="18" stroke="#F59E0B" strokeWidth="1.2" strokeOpacity="0.45" />
      </motion.g>
    </motion.g>

    {/* Central Glow & Bell Pivoting Logically from Top Hook (100px, 85px) */}
    <motion.circle
      cx="100"
      cy="100"
      r="24"
      fill="url(#bento-alert-glow)"
      animate={{ scale: [1, 1.15, 1], opacity: [0.45, 0.75, 0.45] }}
      transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
      style={{ transformOrigin: '100px 100px' }}
    />
    <motion.g
      stroke="#F59E0B"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
      animate={{ rotate: [0, -7, 7, -5, 5, 0] }}
      transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut', repeatDelay: 1.5 }}
      style={{ transformOrigin: '100px 85px' }}
    >
      <path d="M100 85 C95 85 92 88 92 93 V105 C92 108 90 110 88 112 H112 C110 110 108 108 108 105 V93 C108 88 105 85 100 85 Z" />
      <path d="M97 115 C97 116.5 98.5 118 100 118 C101.5 118 103 116.5 103 115" />
    </motion.g>

    {/* Anomaly Ping Nodes (Visible at rest, pulse outward cleanly on hover) */}
    {[
      { cx: 134, cy: 52, maxR: 13, delay: 0.2 },
      { cx: 60, cy: 138, maxR: 15, delay: 1.1 },
      { cx: 158, cy: 128, maxR: 11, delay: 1.9 },
    ].map((ping, idx) => (
      <g key={idx}>
        <motion.circle
          cx={ping.cx}
          cy={ping.cy}
          r="3"
          stroke="#EF4444"
          strokeWidth="1.5"
          animate={{ r: [3, ping.maxR], opacity: [0.8, 0] }}
          transition={{ duration: 2.4, repeat: Infinity, delay: ping.delay, ease: 'easeOut' }}
        />
        <circle cx={ping.cx} cy={ping.cy} r="3.5" fill="#EF4444" opacity="0.85" />
      </g>
    ))}
  </svg>
);

const APIGraphic = () => {
  const paths = [
    'M 100 100 C 100 54, 46 54, 24 40',
    'M 100 100 C 100 54, 154 54, 176 40',
    'M 100 100 C 100 146, 46 146, 24 160',
    'M 100 100 C 100 146, 154 146, 176 160',
  ];
  const nodes = [
    { cx: 24, cy: 40, delay: 0 },
    { cx: 176, cy: 40, delay: 0.35 },
    { cx: 24, cy: 160, delay: 0.7 },
    { cx: 176, cy: 160, delay: 1.05 },
  ];

  return (
    <svg
      className="absolute -bottom-6 -right-6 w-60 h-60 pointer-events-none"
      viewBox="0 0 200 200"
      fill="none"
    >
      {/* Symmetric Cubic Bezier Bus */}
      {paths.map((d, i) => (
        <path key={i} d={d} stroke="#8B5CF6" strokeWidth="1.5" opacity="0.22" fill="none" />
      ))}

      {/* Outbound Data Packets (Originate at Core → Arrive at Outer Nodes) */}
      {paths.map((d, i) => (
        <motion.path
          key={`pkt-${i}`}
          d={d}
          stroke="#A78BFA"
          strokeWidth="2.5"
          strokeLinecap="round"
          fill="none"
          strokeDasharray="12 140"
          initial={{ strokeDashoffset: 0, opacity: 0.55 }}
          animate={{ strokeDashoffset: [0, -152] }}
          variants={{ hover: { opacity: 1 } }}
          transition={{ duration: 1.8, repeat: Infinity, ease: 'linear', delay: i * 0.28 }}
        />
      ))}

      {/* Outer Endpoint Nodes */}
      {nodes.map((n, i) => (
        <g key={i}>
          <motion.circle
            cx={n.cx}
            cy={n.cy}
            r="6"
            stroke="#8B5CF6"
            strokeWidth="1.5"
            className="fill-background"
            animate={{ scale: [1, 1.2, 1] }}
            transition={{ duration: 2.4, repeat: Infinity, delay: n.delay, ease: 'easeInOut' }}
            style={{ transformOrigin: `${n.cx}px ${n.cy}px` }}
          />
          <circle cx={n.cx} cy={n.cy} r="2.5" fill="#A78BFA" />
        </g>
      ))}

      {/* Crisp Central API Hub */}
      <circle cx="100" cy="100" r="16" className="fill-background" stroke="#8B5CF6" strokeWidth="2.5" />
      <motion.circle
        cx="100"
        cy="100"
        r="6"
        fill="#8B5CF6"
        animate={{ scale: [1, 1.25, 1] }}
        transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
        style={{ transformOrigin: '100px 100px' }}
      />
    </svg>
  );
};

const PromoGraphic = () => (
  <svg
    className="absolute -bottom-6 -right-6 w-60 h-60 pointer-events-none"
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

    {/* Promo Lift Curve & Fill (Visible at rest, smoothly draws & highlights on hover) */}
    <motion.g
      initial={{ opacity: 0.75 }}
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
            pathLength: [0.15, 1],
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
    className="absolute -bottom-6 -right-6 w-60 h-60 pointer-events-none"
    viewBox="0 0 200 200"
    fill="none"
  >
    <defs>
      <clipPath id="bento-shield-clip">
        <path d="M 100 42 L 138 56 V 100 C 138 128, 120 152, 100 166 C 80 152, 62 128, 62 100 V 56 Z" />
      </clipPath>
    </defs>

    {/* Concentric Precision Rings */}
    <motion.g
      animate={{ rotate: 360 }}
      transition={{ duration: 24, repeat: Infinity, ease: 'linear' }}
      style={{ transformOrigin: '100px 104px' }}
    >
      <circle cx="100" cy="104" r="56" stroke="#64748B" strokeWidth="1.2" strokeDasharray="4 8" opacity="0.35" fill="none" />
    </motion.g>
    <motion.g
      animate={{ rotate: -360 }}
      transition={{ duration: 30, repeat: Infinity, ease: 'linear' }}
      style={{ transformOrigin: '100px 104px' }}
    >
      <circle cx="100" cy="104" r="70" stroke="#64748B" strokeWidth="1" strokeDasharray="8 14" opacity="0.25" fill="none" />
    </motion.g>

    {/* Shield Body (Always visible, sharpens on hover) */}
    <motion.path
      d="M 100 42 L 138 56 V 100 C 138 128, 120 152, 100 166 C 80 152, 62 128, 62 100 V 56 Z"
      stroke="#64748B"
      strokeWidth="2"
      fill="rgba(100,116,139,0.08)"
      initial={{ opacity: 0.7 }}
      variants={{ hover: { opacity: 1, stroke: '#94A3B8', transition: { duration: 0.3 } } }}
    />

    {/* Bounded Laser Scan Clipped Strictly Inside the Shield */}
    <g clipPath="url(#bento-shield-clip)">
      <motion.rect
        x="62"
        y="46"
        width="76"
        height="2"
        fill="#3B82F6"
        initial={{ opacity: 0 }}
        variants={{
          hover: {
            y: [0, 112, 0],
            opacity: [0, 0.9, 0.9, 0],
            transition: { duration: 2.2, repeat: Infinity, ease: 'easeInOut' },
          },
        }}
      />
    </g>

    {/* Lock Core (Visible at rest, subtle lock pulse on hover) */}
    <motion.g
      initial={{ opacity: 0.8 }}
      variants={{
        hover: {
          opacity: 1,
          scale: [1, 1.08, 1],
          transition: { duration: 0.45 },
        },
      }}
      style={{ transformOrigin: '100px 102px' }}
    >
      <rect x="86" y="92" width="28" height="22" rx="4" className="fill-background" stroke="#94A3B8" strokeWidth="2" />
      <path d="M 91 92 V 83 A 9 9 0 0 1 109 83 V 92" stroke="#94A3B8" strokeWidth="2" fill="none" />
      <circle cx="100" cy="103" r="2.5" fill="#94A3B8" />
    </motion.g>
  </svg>
);

const ExportsGraphic = () => (
  <svg
    className="absolute -bottom-6 -right-6 w-60 h-60 pointer-events-none"
    viewBox="0 0 200 200"
    fill="none"
  >
    {/* Structured Spreadsheet Grid (Visible at rest) */}
    <g stroke="#EC4899" strokeWidth="1.2" opacity="0.28" fill="none">
      <rect x="46" y="44" width="108" height="92" rx="6" className="fill-background/80" />
      <path d="M46 68 H154 M46 92 H154 M46 116 H154" strokeWidth="1" />
      <path d="M82 44 V136 M118 44 V136" strokeWidth="1" />
    </g>

    {/* Data Cells (Visible at rest, cascade cleanly on hover) */}
    {[0, 1, 2].map((row) => (
      <motion.g
        key={row}
        initial={{ opacity: 0.72, y: 0 }}
        variants={{
          hover: {
            opacity: [0.35, 1],
            y: [-4, 0],
            transition: { duration: 0.35, delay: row * 0.08, ease: [0.22, 1, 0.36, 1] },
          },
        }}
      >
        <rect x="51" y={49 + row * 24} width="26" height="14" rx="2.5" fill="#EC4899" opacity="0.7" />
        <rect x="87" y={49 + row * 24} width="26" height="14" rx="2.5" fill="#EC4899" opacity="0.45" />
        <rect x="123" y={49 + row * 24} width="26" height="14" rx="2.5" fill="#EC4899" opacity="0.25" />
      </motion.g>
    ))}

    {/* Download Action Badge (Bottom Center of Matrix, Arrow Pulses Downward Logically) */}
    <motion.g
      initial={{ y: 0, opacity: 0.9 }}
      variants={{
        hover: {
          y: -2,
          opacity: 1,
          transition: { duration: 0.25 },
        },
      }}
    >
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
            transition: { duration: 1, repeat: Infinity, ease: 'easeInOut' },
          },
        }}
      />
      <path d="M92 146 H108" fill="none" stroke="#EC4899" strokeWidth="2.2" strokeLinecap="round" />
    </motion.g>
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
    desc: 'Run Prophet, XGBoost, SARIMAX, and Croston SBA through our typed REST endpoints.',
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

      {/* Content (Top-left aligned, clean width so it never collides with SVG corner graphic) */}
      <div className="relative z-20 pointer-events-none max-w-[62%]">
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
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 auto-rows-[300px] relative z-10">
          {cards.map((card, i) => (
            <BentoCard key={card.id} card={card} index={i} />
          ))}
        </div>
      </div>
    </section>
  );
}
