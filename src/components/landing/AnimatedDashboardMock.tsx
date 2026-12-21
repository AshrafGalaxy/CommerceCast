'use client';

import { useState, useEffect, useRef, useMemo } from 'react';
import { motion, AnimatePresence, useInView } from 'framer-motion';
import { MousePointer2, Loader2, Play, Pause, RotateCcw } from 'lucide-react';
import { OverviewMock } from './mocks/OverviewMock';
import { DataUploadMock } from './mocks/DataUploadMock';
import { cn } from '@/lib/utils';

const TOTAL_DURATION_MS = 16000;

const CHAPTERS = [
  { id: 'upload', label: 'Upload', timeMs: 0, caption: 'Step 1: Connecting Data Sources' },
  { id: 'process', label: 'Clean', timeMs: 3200, caption: 'Step 2: Cleaning & Feature Engineering' },
  { id: 'insights', label: 'Insights', timeMs: 6400, caption: 'Step 3: Exploring Live KPIs & Forecasts' },
  { id: 'optimize', label: 'Optimize', timeMs: 9600, caption: 'Step 4: AI Auto-Optimization' },
  { id: 'export', label: 'Export', timeMs: 12800, caption: 'Step 5: Generating Executive Report' },
] as const;

type DerivedTimelineState = {
  globalPhase: 'upload' | 'processing' | 'dashboard';
  uploadHovered: boolean;
  uploadProgress: number;
  processStep: number;
  cursor: { left: string; top: string; opacity: number; clicking: boolean };
  showTooltip: boolean;
  showAiAlert: boolean;
  alertResolved: boolean;
  activeKpi: string;
  extractHovered: boolean;
  showToast: { title: string; desc: string } | null;
  caption: string;
};

function getTimelineState(t: number): DerivedTimelineState {
  // Default baseline
  let globalPhase: 'upload' | 'processing' | 'dashboard' = 'upload';
  let uploadHovered = false;
  let uploadProgress = 0;
  let processStep = 0;
  let cursor = { left: '16%', top: '82%', opacity: 0, clicking: false };
  let showTooltip = false;
  let showAiAlert = false;
  let alertResolved = false;
  let activeKpi = 'revenue';
  let extractHovered = false;
  let showToast: { title: string; desc: string } | null = null;
  let caption: string = CHAPTERS[0].caption;

  if (t < 3200) {
    // Chapter 1: Upload
    globalPhase = 'upload';
    caption = CHAPTERS[0].caption;
    if (t < 450) {
      cursor = { left: '26%', top: '76%', opacity: 1, clicking: false };
    } else if (t < 950) {
      cursor = { left: '50%', top: '54%', opacity: 1, clicking: false };
      uploadHovered = true;
    } else if (t < 1180) {
      cursor = { left: '50%', top: '54%', opacity: 1, clicking: true };
      uploadHovered = true;
    } else {
      cursor = { left: '50%', top: '54%', opacity: 1, clicking: false };
      uploadHovered = true;
      uploadProgress = Math.min(100, Math.round(((t - 1180) / 1500) * 100));
    }
  } else if (t < 6400) {
    // Chapter 2: Processing
    globalPhase = 'processing';
    caption = CHAPTERS[1].caption;
    cursor = { left: '54%', top: '62%', opacity: 0.35, clicking: false };
    if (t >= 3550) processStep = 1;
    if (t >= 4250) processStep = 2;
    if (t >= 4950) processStep = 3;
    if (t >= 5650) processStep = 4;
  } else if (t < 9600) {
    // Chapter 3: Dashboard & Chart Hover + Sales KPI
    globalPhase = 'dashboard';
    caption = CHAPTERS[2].caption;
    if (t < 6900) {
      cursor = { left: '24%', top: '68%', opacity: 1, clicking: false };
    } else if (t < 8250) {
      cursor = { left: '60%', top: '72%', opacity: 1, clicking: false };
      showTooltip = true;
    } else if (t < 8650) {
      cursor = { left: '37%', top: '22%', opacity: 1, clicking: false };
    } else if (t < 8880) {
      cursor = { left: '37%', top: '22%', opacity: 1, clicking: true };
      activeKpi = 'sales';
    } else {
      cursor = { left: '37%', top: '22%', opacity: 1, clicking: false };
      activeKpi = 'sales';
    }
  } else if (t < 12800) {
    // Chapter 4: AI Auto-Optimization & KPI Switching
    globalPhase = 'dashboard';
    caption = CHAPTERS[3].caption;
    activeKpi = 'sales';
    if (t < 12100) {
      showAiAlert = true;
    }
    if (t < 10300) {
      cursor = { left: '62%', top: '22%', opacity: 1, clicking: false };
    } else if (t < 10900) {
      cursor = { left: '88%', top: '21%', opacity: 1, clicking: false };
    } else if (t < 11150) {
      cursor = { left: '88%', top: '21%', opacity: 1, clicking: true };
      alertResolved = true;
    } else if (t < 11900) {
      cursor = { left: '62%', top: '22%', opacity: 1, clicking: false };
      alertResolved = true;
      activeKpi = 'aov';
    } else {
      cursor = { left: '88%', top: '22%', opacity: 1, clicking: false };
      activeKpi = 'customers';
    }
  } else {
    // Chapter 5: Export Report
    globalPhase = 'dashboard';
    caption = CHAPTERS[4].caption;
    activeKpi = 'customers';
    if (t < 13300) {
      cursor = { left: '87%', top: '9%', opacity: 1, clicking: false };
      extractHovered = true;
    } else if (t < 13550) {
      cursor = { left: '87%', top: '9%', opacity: 1, clicking: true };
      extractHovered = true;
    } else if (t < 14450) {
      cursor = { left: '87%', top: '9%', opacity: 1, clicking: false };
      showToast = {
        title: 'Compiling AI predictions...',
        desc: 'Applying P10–P90 confidence intervals.',
      };
    } else {
      cursor = { left: '82%', top: '16%', opacity: 0.4, clicking: false };
      showToast = {
        title: 'Report Downloaded',
        desc: 'Sales_Forecast_Q4.pdf',
      };
    }
  }

  return {
    globalPhase,
    uploadHovered,
    uploadProgress,
    processStep,
    cursor,
    showTooltip,
    showAiAlert,
    alertResolved,
    activeKpi,
    extractHovered,
    showToast,
    caption,
  };
}

function formatSeconds(ms: number): string {
  const secs = Math.floor(ms / 1000);
  return `0:${String(secs).padStart(2, '0')}`;
}

export function AnimatedDashboardMock({ isExpanded }: { isExpanded?: boolean }) {
  const [currentTimeMs, setCurrentTimeMs] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const isInView = useInView(containerRef, { once: false, amount: 0.15 });
  const shouldPlay = isExpanded !== false && isInView && !isPaused;

  useEffect(() => {
    if (!shouldPlay) return;
    const tickMs = 50;
    const timer = window.setInterval(() => {
      setCurrentTimeMs((prev) => (prev + tickMs >= TOTAL_DURATION_MS ? 0 : prev + tickMs));
    }, tickMs);
    return () => window.clearInterval(timer);
  }, [shouldPlay]);

  const state = useMemo(() => getTimelineState(currentTimeMs), [currentTimeMs]);
  const progressPct = (currentTimeMs / TOTAL_DURATION_MS) * 100;

  return (
    <div
      ref={containerRef}
      className="flex-1 flex overflow-hidden relative rounded-r-[inherit] bg-gradient-to-br from-background to-muted/20"
    >
      {/* Top Floating Step Caption */}
      <AnimatePresence mode="wait">
        <motion.div
          key={state.caption}
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="absolute top-4 w-full flex justify-center z-[60] pointer-events-none"
        >
          <div className="bg-background/90 backdrop-blur-xl border border-border/80 shadow-md px-4 py-1.5 rounded-full flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-blue-500 animate-pulse" />
            <span className="text-xs font-semibold text-foreground tracking-wide whitespace-nowrap">
              {state.caption}
            </span>
          </div>
        </motion.div>
      </AnimatePresence>

      {/* Smoothly Gliding Cursor with Click Ripple */}
      <motion.div
        animate={{
          left: state.cursor.left,
          top: state.cursor.top,
          opacity: state.cursor.opacity,
          scale: state.cursor.clicking ? 0.86 : 1,
        }}
        transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
        className="absolute z-50 pointer-events-none flex flex-col items-start drop-shadow-lg"
      >
        <div className="relative">
          {state.cursor.clicking && (
            <motion.span
              initial={{ scale: 0.4, opacity: 0.9 }}
              animate={{ scale: 2.2, opacity: 0 }}
              transition={{ duration: 0.35, ease: 'easeOut' }}
              className="absolute -left-1.5 -top-1.5 h-6 w-6 rounded-full border-2 border-blue-500"
            />
          )}
          <MousePointer2
            className="w-5 h-5 text-foreground fill-background -rotate-12"
            strokeWidth={1.75}
          />
        </div>
        <div className="bg-blue-600 text-white text-[10px] px-2 py-0.5 rounded-full font-semibold shadow-sm ml-4 mt-0.5 border border-blue-400/50">
          Analyst
        </div>
      </motion.div>

      {/* Main Content Area */}
      <div className="flex-1 relative overflow-hidden flex flex-col items-center justify-center p-3 sm:p-4 lg:p-6">
        <div className="w-full h-full flex flex-col max-w-[1280px]">
          <OverviewMock
            activeKpi={state.activeKpi}
            dateActive={false}
            extractHovered={state.extractHovered}
            showTooltip={state.showTooltip}
            showAiAlert={state.showAiAlert}
            alertResolved={state.alertResolved}
          />
        </div>

        {/* Upload / Processing Modal Overlay */}
        <AnimatePresence>
          {state.globalPhase !== 'dashboard' && (
            <motion.div
              key="upload_flow"
              className="absolute inset-0 z-40 bg-background/65 backdrop-blur-md flex items-center justify-center p-6"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.35 }}
            >
              <DataUploadMock
                phase={state.globalPhase}
                uploadHovered={state.uploadHovered}
                uploadProgress={state.uploadProgress}
                processStep={state.processStep}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Live Toast Feedback */}
      <AnimatePresence>
        {state.showToast && (
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.95 }}
            transition={{ duration: 0.22 }}
            className="absolute bottom-20 sm:bottom-6 right-5 z-50 bg-background/95 backdrop-blur border border-border/80 p-3 rounded-lg shadow-xl flex items-start gap-2.5 max-w-[250px]"
          >
            <div className="w-6 h-6 rounded-md bg-blue-500/10 border border-blue-500/20 flex items-center justify-center shrink-0 mt-0.5">
              {state.showToast.title.includes('Downloaded') ? (
                <div className="w-2 h-2 rounded-full bg-emerald-500" />
              ) : (
                <Loader2 className="w-3.5 h-3.5 text-blue-500 animate-spin" />
              )}
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-xs font-bold leading-tight">{state.showToast.title}</span>
              <span className="text-[10px] text-muted-foreground leading-snug">
                {state.showToast.desc}
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Interactive Scrubbable Walkthrough Controller */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 sm:left-5 sm:translate-x-0 z-50 flex items-center gap-3 px-3.5 py-2 rounded-full bg-background/90 backdrop-blur-xl border border-border/80 shadow-lg max-w-[calc(100%-2rem)]">
        <button
          type="button"
          onClick={() => setIsPaused((p) => !p)}
          aria-label={isPaused ? 'Play walkthrough' : 'Pause walkthrough'}
          className="h-7 w-7 rounded-full bg-primary/10 text-primary hover:bg-primary/20 transition-colors flex items-center justify-center shrink-0 cursor-pointer"
        >
          {isPaused ? (
            <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
          ) : (
            <Pause className="w-3.5 h-3.5 fill-current" />
          )}
        </button>

        {/* Scrubbable Progress Track + Chapter Markers */}
        <div className="relative w-36 sm:w-52 h-5 flex items-center">
          <div className="w-full h-1.5 bg-muted rounded-full overflow-hidden pointer-events-none">
            <div
              className="h-full bg-gradient-to-r from-blue-600 to-sky-400 transition-[width] duration-75"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          {/* Clickable Chapter Dots */}
          {CHAPTERS.map((ch) => {
            const leftPct = (ch.timeMs / TOTAL_DURATION_MS) * 100;
            const passed = currentTimeMs >= ch.timeMs;
            return (
              <button
                key={ch.id}
                type="button"
                title={ch.label}
                aria-label={`Jump to ${ch.label}`}
                onClick={() => setCurrentTimeMs(ch.timeMs)}
                style={{ left: `${leftPct}%` }}
                className={cn(
                  'absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-2.5 w-2.5 rounded-full border transition-transform hover:scale-125 z-20 cursor-pointer',
                  passed
                    ? 'bg-blue-500 border-background'
                    : 'bg-background border-border hover:border-blue-400'
                )}
              />
            );
          })}

          {/* Invisible Range Input for Smooth Dragging/Scrubbing */}
          <input
            type="range"
            min={0}
            max={TOTAL_DURATION_MS - 50}
            step={50}
            value={currentTimeMs}
            aria-label="Scrub walkthrough timeline"
            onChange={(e) => setCurrentTimeMs(Number(e.target.value))}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
          />
        </div>

        <span className="hidden sm:inline-block text-[11px] font-mono text-muted-foreground tabular-nums shrink-0">
          {formatSeconds(currentTimeMs)} / {formatSeconds(TOTAL_DURATION_MS)}
        </span>

        <button
          type="button"
          onClick={() => {
            setCurrentTimeMs(0);
            setIsPaused(false);
          }}
          aria-label="Restart walkthrough"
          title="Restart"
          className="h-7 w-7 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors flex items-center justify-center shrink-0 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
