import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Habit } from '@/types';
import { useAppearance, type StyleId } from '@/hooks/useAppearance';
import { STYLE_DESIGN_META } from '@/lib/styleMeta';
import { StyleIcon } from '@/components/ui/StyleIcon';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';

const MONTHS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const DAY_LABELS_DEFAULT = ['Lun', '', 'Mié', '', 'Vie', '', ''];
const DAY_LABELS_TECH = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const ASCII_LEVELS = ['·', '░', '▒', '▓', '█'];

interface HabitHeatmapProps {
  habits: Habit[];
  getTodayStatus: (id: string) => boolean;
  getStreak: (id: string) => number;
}

interface CellStyleConfig {
  cellSize: number;
  gap: number;
  radiusClass: string;
  baseBg: (level: number) => string;
  todayRing: string;
  extraClass: (level: number, isToday: boolean) => string;
  border: (level: number) => string | undefined;
  shadow: (level: number) => string | undefined;
}

function getStyleConfig(style: StyleId): CellStyleConfig {
  switch (style) {
    case 'brutal':
      return {
        cellSize: 15,
        gap: 4,
        radiusClass: 'rounded-none',
        baseBg: (l) =>
          l === 0
            ? 'var(--ui-surface-2)'
            : l === 1
              ? 'color-mix(in srgb, var(--ui-accent-2) 55%, var(--ui-surface))'
              : l === 2
                ? 'var(--ui-accent-2)'
                : l === 3
                  ? 'var(--ui-accent)'
                  : 'var(--ui-success)',
        todayRing: 'ring-2 ring-[var(--ui-border)] outline outline-2 outline-[var(--ui-accent-2)] outline-offset-1',
        extraClass: (l) => (l > 0 ? 'hover:-translate-y-0.5 hover:-translate-x-0.5' : 'hover:border-accent'),
        border: (l) => (l > 0 ? '2px solid var(--ui-border)' : '1px solid color-mix(in srgb, var(--ui-border) 55%, transparent)'),
        shadow: (l) => (l >= 3 ? '2px 2px 0 var(--ui-border)' : undefined),
      };
    case 'editorial':
      return {
        cellSize: 14,
        gap: 3,
        radiusClass: 'rounded-[1px]',
        baseBg: (l) =>
          l === 0
            ? 'transparent'
            : l === 1
              ? 'color-mix(in srgb, var(--ui-text) 20%, transparent)'
              : l === 2
                ? 'color-mix(in srgb, var(--ui-accent) 48%, transparent)'
                : l === 3
                  ? 'color-mix(in srgb, var(--ui-accent) 78%, transparent)'
                  : 'var(--ui-text)',
        todayRing: 'outline outline-2 outline-[var(--ui-accent)] outline-offset-1',
        extraClass: () => 'hover:opacity-80',
        border: (l) => (l === 0 ? '1px solid var(--ui-border)' : '1px solid transparent'),
        shadow: () => undefined,
      };
    case 'glass':
      return {
        cellSize: 14,
        gap: 4,
        radiusClass: 'rounded-[4px]',
        baseBg: (l) => `var(--ui-heat-${l})`,
        todayRing: 'ring-2 ring-[var(--ui-accent-2)] shadow-[0_0_12px_var(--ui-accent-2)]',
        extraClass: (l) => (l > 0 ? 'hover:scale-110' : 'hover:bg-white/10'),
        border: (l) =>
          l === 0
            ? '1px solid color-mix(in srgb, var(--ui-text) 7%, transparent)'
            : '1px solid color-mix(in srgb, var(--ui-text) 18%, transparent)',
        shadow: (l) => (l >= 3 ? 'inset 0 1px 0 rgb(255 255 255 / 0.25), 0 0 8px color-mix(in srgb, var(--ui-accent-2) 24%, transparent)' : 'inset 0 1px 0 rgb(255 255 255 / 0.1)'),
      };
    case 'terminal':
      return {
        cellSize: 15,
        gap: 3,
        radiusClass: 'rounded-none',
        baseBg: () => 'transparent',
        todayRing: 'terminal-cursor ring-1 ring-accent bg-accent/15',
        extraClass: () => 'font-mono text-[13px] leading-none flex items-center justify-center',
        border: (l) => (l > 0 ? undefined : undefined),
        shadow: () => undefined,
      };
    case 'lofi':
      return {
        cellSize: 15,
        gap: 4,
        radiusClass: 'rounded-full',
        baseBg: (l) =>
          l === 0
            ? 'color-mix(in srgb, var(--ui-border) 35%, transparent)'
            : l === 1
              ? 'color-mix(in srgb, var(--ui-accent) 32%, var(--ui-surface))'
              : l === 2
                ? 'color-mix(in srgb, var(--ui-accent) 56%, var(--ui-surface))'
                : l === 3
                  ? 'var(--ui-accent-2)'
                  : 'var(--ui-accent)',
        todayRing: 'outline outline-2 outline-dashed outline-[var(--ui-accent)] outline-offset-2',
        extraClass: (l) => (l > 0 ? 'scale-[0.96] hover:scale-110' : 'scale-50 hover:scale-90'),
        border: (l) => (l >= 2 ? '1px solid color-mix(in srgb, var(--ui-text) 18%, transparent)' : undefined),
        shadow: () => undefined,
      };
    case 'nordic':
      return {
        cellSize: 14,
        gap: 5,
        radiusClass: 'rounded-[6px]',
        baseBg: (l) =>
          l === 0
            ? 'var(--ui-surface-2)'
            : l === 1
              ? 'color-mix(in srgb, var(--ui-accent) 30%, var(--ui-surface-2))'
              : l === 2
                ? 'color-mix(in srgb, var(--ui-accent) 55%, var(--ui-surface-2))'
                : l === 3
                  ? 'color-mix(in srgb, var(--ui-accent) 80%, var(--ui-surface-2))'
                  : 'var(--ui-accent)',
        todayRing: 'ring-2 ring-[var(--ui-accent-2)] ring-offset-1 ring-offset-[var(--ui-surface)]',
        extraClass: () => 'hover:opacity-85',
        border: () => undefined,
        shadow: () => undefined,
      };
    case 'blueprint':
      return {
        cellSize: 14,
        gap: 4,
        radiusClass: 'rounded-[1px]',
        baseBg: (l) =>
          l === 0
            ? 'transparent'
            : l === 1
              ? 'color-mix(in srgb, var(--ui-accent) 22%, transparent)'
              : l === 2
                ? 'color-mix(in srgb, var(--ui-accent) 48%, transparent)'
                : l === 3
                  ? 'color-mix(in srgb, var(--ui-accent) 78%, transparent)'
                  : 'var(--ui-accent-2)',
        todayRing: 'outline outline-2 outline-[var(--ui-accent-2)] outline-offset-1',
        extraClass: () => 'hover:border-[var(--ui-accent)]',
        border: (l) =>
          l === 0
            ? '1px dashed color-mix(in srgb, var(--ui-accent) 30%, var(--ui-border))'
            : '1px solid var(--ui-accent)',
        shadow: () => undefined,
      };
    case 'pop':
      return {
        cellSize: 15,
        gap: 4,
        radiusClass: 'rounded-[7px]',
        baseBg: (l) =>
          l === 0
            ? 'var(--ui-surface-2)'
            : l === 1
              ? 'color-mix(in srgb, var(--ui-info) 55%, var(--ui-surface))'
              : l === 2
                ? 'var(--ui-accent-2)'
                : l === 3
                  ? 'var(--ui-accent)'
                  : 'var(--ui-success)',
        todayRing: 'ring-2 ring-[var(--ui-accent)] ring-offset-2 ring-offset-[var(--ui-surface)]',
        extraClass: (l) => (l > 0 ? 'hover:scale-125' : 'hover:scale-110'),
        border: (l) => (l > 0 ? '1.5px solid color-mix(in srgb, var(--ui-text) 20%, transparent)' : '1px solid var(--ui-border)'),
        shadow: (l) => (l >= 3 ? '0 2px 0 color-mix(in srgb, var(--ui-text) 25%, transparent)' : undefined),
      };
    case 'noir':
      return {
        cellSize: 13,
        gap: 3,
        radiusClass: 'rounded-[1px]',
        baseBg: (l) =>
          l === 0
            ? 'var(--ui-surface-2)'
            : l === 1
              ? 'color-mix(in srgb, var(--ui-text) 22%, var(--ui-surface))'
              : l === 2
                ? 'color-mix(in srgb, var(--ui-text) 46%, var(--ui-surface))'
                : l === 3
                  ? 'color-mix(in srgb, var(--ui-accent) 68%, var(--ui-surface))'
                  : 'var(--ui-accent)',
        todayRing: 'outline outline-1 outline-[var(--ui-accent)] outline-offset-2',
        extraClass: () => 'hover:opacity-80',
        border: (l) => (l === 4 ? '1px solid var(--ui-accent)' : '1px solid var(--ui-border)'),
        shadow: () => undefined,
      };
    case 'synth':
      return {
        cellSize: 14,
        gap: 4,
        radiusClass: 'rounded-[3px]',
        baseBg: (l) =>
          l === 0
            ? 'color-mix(in srgb, var(--ui-border) 45%, transparent)'
            : l === 1
              ? 'color-mix(in srgb, var(--ui-info) 55%, var(--ui-surface))'
              : l === 2
                ? 'var(--ui-info)'
                : l === 3
                  ? 'var(--ui-accent)'
                  : 'var(--ui-accent-2)',
        todayRing: 'ring-2 ring-[var(--ui-accent-2)] shadow-[0_0_14px_var(--ui-accent-2)]',
        extraClass: (l) => (l > 0 ? 'hover:scale-110' : ''),
        border: (l) => (l > 0 ? '1px solid color-mix(in srgb, var(--ui-text) 30%, transparent)' : '1px solid var(--ui-border)'),
        shadow: (l) =>
          l === 4
            ? '0 0 10px var(--ui-accent-2)'
            : l === 3
              ? '0 0 8px var(--ui-accent)'
              : l === 2
                ? '0 0 6px var(--ui-info)'
                : undefined,
      };
    default: // clay
      return {
        cellSize: 14,
        gap: 4,
        radiusClass: 'rounded-full',
        baseBg: (l) => `var(--ui-heat-${l})`,
        todayRing: 'ring-2 ring-[var(--ui-accent)] ring-offset-2 ring-offset-[var(--ui-surface)]',
        extraClass: () => 'hover:-translate-y-0.5',
        border: () => undefined,
        shadow: () => '0 2px 4px var(--ui-shadow-color), 0 1px 2px var(--ui-inset-top) inset',
      };
  }
}

interface HeatmapHoverInfo {
  label: string;
  count: number;
  isToday: boolean;
}

const HeatmapGrid = memo(function HeatmapGrid({
  weeks,
  monthRanges,
  countsByDay,
  todayMs,
  maxCount,
  cfg,
  style,
  colW,
  labelW,
  dayLabels,
  onHover,
}: {
  weeks: Date[][];
  monthRanges: { name: string; start: number; end: number }[];
  countsByDay: Map<number, number>;
  todayMs: number;
  maxCount: number;
  cfg: CellStyleConfig;
  style: StyleId;
  colW: number;
  labelW: number;
  dayLabels: string[];
  onHover: (info: HeatmapHoverInfo | null) => void;
}) {
  const getLevel = (c: number) => {
    if (c === 0) return 0;
    const r = c / maxCount;
    return r <= 0.25 ? 1 : r <= 0.5 ? 2 : r <= 0.75 ? 3 : 4;
  };

  return (
    <div className="inline-block min-w-full">
      {/* Etiquetas de mes */}
      <div className="flex mb-1.5" style={{ paddingLeft: `${labelW + 8}px` }}>
        {monthRanges.map((m, i) => (
          <div
            key={`${m.name}-${i}`}
            style={{ width: `${Math.max(1, (m.end - m.start) * colW)}px` }}
            className={cn(
              'text-[10px] font-medium leading-none shrink-0 truncate',
              style === 'terminal' ? 'font-mono text-accent/80 uppercase' : 'text-text-muted',
              style === 'blueprint' && 'font-mono text-accent uppercase',
              style === 'brutal' && 'font-bold text-text-primary uppercase',
              style === 'noir' && 'tracking-[0.12em] uppercase',
            )}
          >
            {m.name}
          </div>
        ))}
      </div>

      {/* Filas de días */}
      <div className="flex flex-col" style={{ gap: `${cfg.gap}px` }}>
        {dayLabels.map((label, d) => (
          <div key={d} className="flex items-center" style={{ gap: '8px' }}>
            <span
              className={cn(
                'text-[10px] text-right leading-none shrink-0',
                style === 'terminal' ? 'font-mono text-accent/70' : 'text-text-muted',
                style === 'blueprint' && 'font-mono text-accent',
              )}
              style={{ width: `${labelW}px` }}
            >
              {label}
            </span>

            <div className="flex shrink-0" style={{ gap: `${cfg.gap}px` }}>
              {weeks.map((week, w) => {
                const date = week[d];
                const timeMs = date.getTime();
                const isFuture = timeMs > todayMs;
                const isToday = timeMs === todayMs;
                const c = isFuture ? 0 : (countsByDay.get(timeMs) ?? 0);
                const level = getLevel(c);
                const dateLabel = `${date.getDate()} de ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
                const ariaText = isFuture
                  ? `${dateLabel}: futuro`
                  : `${dateLabel}${isToday ? ' (Hoy)' : ''}: ${c} ${c === 1 ? 'hábito' : 'hábitos'}`;

                return (
                  <button
                    key={`${w}-${d}`}
                    type="button"
                    role="gridcell"
                    disabled={isFuture}
                    aria-label={ariaText}
                    aria-current={isToday ? 'date' : undefined}
                    onMouseEnter={() => !isFuture && onHover({ label: dateLabel, count: c, isToday })}
                    onMouseLeave={() => onHover(null)}
                    onFocus={() => !isFuture && onHover({ label: dateLabel, count: c, isToday })}
                    onBlur={() => onHover(null)}
                    onClick={() => {
                      if (!isFuture) {
                        toast(
                          `${dateLabel}${isToday ? ' (Hoy)' : ''}: ${c} ${c === 1 ? 'hábito' : 'hábitos'}`,
                          'info',
                        );
                      }
                    }}
                    className={cn(
                      'shrink-0 transition-transform duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                      cfg.radiusClass,
                      cfg.extraClass(level, isToday),
                      isFuture && 'opacity-20 cursor-default',
                      !isFuture && 'cursor-pointer',
                      isToday && cfg.todayRing,
                    )}
                    style={{
                      width: `${cfg.cellSize}px`,
                      height: `${cfg.cellSize}px`,
                      background: isFuture ? 'transparent' : cfg.baseBg(level),
                      border: isFuture
                        ? '1px dotted color-mix(in srgb, var(--ui-border) 50%, transparent)'
                        : cfg.border(level),
                      boxShadow: isFuture ? undefined : cfg.shadow(level),
                      color:
                        style === 'terminal'
                          ? level === 0
                            ? 'color-mix(in srgb, var(--ui-text-muted) 45%, transparent)'
                            : level >= 3
                              ? 'var(--ui-accent)'
                              : 'color-mix(in srgb, var(--ui-accent) 70%, var(--ui-surface))'
                          : undefined,
                    }}
                  >
                    {style === 'terminal' ? (isFuture ? ' ' : ASCII_LEVELS[level]) : null}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
});

export const HabitHeatmap = memo(function HabitHeatmap({ habits, getTodayStatus, getStreak }: HabitHeatmapProps) {
  const { style } = useAppearance();
  const meta = STYLE_DESIGN_META[style];
  const cfg = useMemo(() => getStyleConfig(style), [style]);

  const containerRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [totalWeeks, setTotalWeeks] = useState(36);
  const [hovered, setHovered] = useState<HeatmapHoverInfo | null>(null);
  const [isScrolledLeft, setIsScrolledLeft] = useState(false);

  const handleHover = useCallback((info: HeatmapHoverInfo | null) => {
    setHovered(info);
  }, []);

  // Calcula dinámicamente cuántas semanas entran sin scroll horizontal en escritorio (hasta 52 semanas como GitHub)
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    let rafId: number | null = null;
    const updateWeeks = () => {
      const width = el.clientWidth;
      if (width <= 0) return;
      const labelColWidth = style === 'blueprint' || style === 'terminal' ? 28 : 34;
      const colStep = cfg.cellSize + cfg.gap;
      const available = width - labelColWidth - 12;
      const fit = Math.floor(available / colStep);
      const nextWeeks = width < 700 ? 24 : Math.max(16, Math.min(52, fit));
      setTotalWeeks((prev) => (prev === nextWeeks ? prev : nextWeeks));
    };

    updateWeeks();
    const ro = new ResizeObserver(() => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(updateWeeks);
    });
    ro.observe(el);
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [cfg.cellSize, cfg.gap, style]);

  // Mantiene la vista anclada al día de hoy (borde derecho, como GitHub) cuando hay scroll horizontal
  const scrollToToday = (behavior: ScrollBehavior = 'auto') => {
    const sc = scrollRef.current;
    if (!sc) return;
    sc.scrollTo({ left: sc.scrollWidth, behavior });
  };

  useEffect(() => {
    scrollToToday('auto');
  }, [totalWeeks, style]);

  const handleScroll = () => {
    const sc = scrollRef.current;
    if (!sc) return;
    setIsScrolledLeft(sc.scrollWidth - sc.clientWidth - sc.scrollLeft > 24);
  };

  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  const todayMs = today.getTime();

  // Precomputa conteo por fecha en O(n)
  const countsByDay = useMemo(() => {
    const map = new Map<number, number>();
    for (const h of habits) {
      for (const cd of h.completionDates) {
        const d = new Date(cd);
        d.setHours(0, 0, 0, 0);
        const key = d.getTime();
        map.set(key, (map.get(key) ?? 0) + 1);
      }
    }
    return map;
  }, [habits]);

  // Construye semanas de más vieja (izq) -> semana actual / HOY (der)
  const { weeks, monthRanges, totalDoneInWindow } = useMemo(() => {
    const dow = today.getDay();
    const thisMonday = new Date(today);
    thisMonday.setDate(today.getDate() - (dow === 0 ? 6 : dow - 1));

    const builtWeeks: Date[][] = [];
    let total = 0;

    for (let w = 0; w < totalWeeks; w++) {
      const week: Date[] = [];
      for (let d = 0; d < 7; d++) {
        const date = new Date(thisMonday);
        date.setDate(date.getDate() - (totalWeeks - 1 - w) * 7 + d);
        date.setHours(0, 0, 0, 0);
        total += countsByDay.get(date.getTime()) ?? 0;
        week.push(date);
      }
      builtWeeks.push(week);
    }

    const ranges: { name: string; start: number; end: number }[] = [];
    let curMonth: number | null = null;
    let curStart = 0;
    builtWeeks.forEach((week, i) => {
      const m = week[3].getMonth();
      if (curMonth !== null && m !== curMonth) {
        ranges.push({ name: MONTHS[curMonth], start: curStart, end: i });
        curStart = i;
      }
      curMonth = m;
    });
    if (curMonth !== null) {
      ranges.push({ name: MONTHS[curMonth], start: curStart, end: totalWeeks });
    }

    return { weeks: builtWeeks, monthRanges: ranges, totalDoneInWindow: total };
  }, [today, totalWeeks, countsByDay]);

  const maxCount = Math.max(habits.length, 1);

  const completedToday = habits.filter((h) => getTodayStatus(h.id)).length;
  const bestStreak = habits.length > 0 ? Math.max(...habits.map((h) => getStreak(h.id)), 0) : 0;
  const colW = cfg.cellSize + cfg.gap;
  const dayLabels = style === 'blueprint' || style === 'terminal' ? DAY_LABELS_TECH : DAY_LABELS_DEFAULT;
  const labelW = style === 'blueprint' || style === 'terminal' ? 20 : 28;

  return (
    <section
      aria-label="Calendario de hábitos"
      className="surface-card p-5 sm:p-6 w-full"
    >
      {/* Header único por estilo */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between mb-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <StyleIcon name="flame" className="w-4 h-4 text-accent" />
            <h2
              className={cn(
                'text-base font-bold text-text-primary tracking-tight',
                style === 'terminal' && 'font-mono text-sm text-accent',
                style === 'editorial' && 'font-display italic text-xl font-normal',
                style === 'noir' && 'font-display text-xl tracking-wide',
                style === 'brutal' && 'font-display uppercase tracking-tight text-lg',
                style === 'lofi' && 'text-2xl font-normal leading-none',
                style === 'blueprint' && 'font-display text-sm tracking-wider text-accent',
                style === 'synth' && 'font-display text-sm tracking-[0.1em]',
              )}
              style={style === 'lofi' ? { fontFamily: 'var(--ui-font-accent)' } : undefined}
            >
              {meta.heatmapTitle}
            </h2>
            <span
              className={cn(
                'px-2 py-0.5 text-[10px] font-semibold',
                style === 'brutal'
                  ? 'bg-accent-2 text-[#111111] border-2 border-[#111111] -rotate-2 uppercase'
                  : style === 'terminal'
                    ? 'border border-accent text-accent font-mono'
                    : style === 'blueprint'
                      ? 'border border-dashed border-accent-2 text-accent-2 font-mono'
                      : style === 'noir'
                        ? 'border border-accent/60 text-accent tracking-widest uppercase'
                        : style === 'pop'
                          ? 'rounded-full bg-accent text-[var(--ui-on-accent)]'
                          : 'rounded-full bg-surface-elevated text-text-muted',
              )}
            >
              {totalWeeks} sem
            </span>
          </div>
          <p className={cn('text-xs text-text-muted', style === 'terminal' && 'font-mono')}>
            {meta.heatmapSubtitle}
          </p>
        </div>

        {/* Resumen rápido + Hoy */}
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div className="flex items-center gap-1.5 text-text-secondary">
            <span className="font-bold metric-number text-text-primary">{completedToday}/{habits.length}</span>
            <span className="text-text-muted">hoy</span>
          </div>
          <span className="text-border" aria-hidden="true">|</span>
          <div className="flex items-center gap-1.5 text-text-secondary">
            <span className="font-bold metric-number text-text-primary">{totalDoneInWindow}</span>
            <span className="text-text-muted">marcas</span>
          </div>
          <span className="text-border" aria-hidden="true">|</span>
          <div className="flex items-center gap-1.5 text-text-secondary">
            <span className="font-bold metric-number text-accent">{bestStreak}d</span>
            <span className="text-text-muted">racha</span>
          </div>
          {isScrolledLeft && (
            <button
              type="button"
              onClick={() => scrollToToday('smooth')}
              className="px-2.5 py-1 text-[11px] font-semibold bg-accent-soft text-accent border border-accent/40 rounded-md hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              Ir a hoy →
            </button>
          )}
        </div>
      </div>

      {/* Área de la grilla (sin scroll en desktop, anclada a HOY en mobile) */}
      <div ref={containerRef} className="w-full">
        <div
          ref={scrollRef}
          onScroll={handleScroll}
          className="overflow-x-auto pb-2"
          style={{ scrollbarGutter: 'stable' }}
        >
          <HeatmapGrid
            weeks={weeks}
            monthRanges={monthRanges}
            countsByDay={countsByDay}
            todayMs={todayMs}
            maxCount={maxCount}
            cfg={cfg}
            style={style}
            colW={colW}
            labelW={labelW}
            dayLabels={dayLabels}
            onHover={handleHover}
          />
        </div>
      </div>

      {/* Footer de la tarjeta: detalle hover/foco + leyenda única por estilo */}
      <div className="mt-3 pt-3 border-t border-border/40 flex flex-wrap items-center justify-between gap-3">
        <div className="min-h-[1.25rem] flex items-center gap-2 text-xs">
          {hovered ? (
            <>
              <span className="font-semibold text-text-primary">
                {hovered.label}
                {hovered.isToday ? ` · ${meta.todayLabel}` : ''}
              </span>
              <span className="text-text-muted">
                — {hovered.count} {hovered.count === 1 ? 'hábito completado' : 'hábitos completados'}
              </span>
            </>
          ) : (
            <span className={cn('text-text-muted', style === 'terminal' && 'font-mono')}>
              {style === 'terminal'
                ? `[HEAD=${today.getDate()} ${MONTHS[today.getMonth()]}] pasa el cursor o enfoca una celda`
                : `Anclado a ${meta.todayLabel.toLowerCase()} (${today.getDate()} de ${MONTHS[today.getMonth()]}) · pasa el cursor para ver el detalle`}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <span className="text-[10px] text-text-muted">Menos</span>
          {[0, 1, 2, 3, 4].map((lvl) => (
            <span
              key={lvl}
              aria-hidden="true"
              className={cn(
                'inline-flex items-center justify-center shrink-0',
                cfg.radiusClass,
                style === 'terminal' && 'font-mono text-[12px] leading-none',
              )}
              style={{
                width: `${style === 'terminal' ? 12 : 12}px`,
                height: `${style === 'terminal' ? 12 : 12}px`,
                background: cfg.baseBg(lvl),
                border: cfg.border(lvl),
                boxShadow: cfg.shadow(lvl),
                color: style === 'terminal' ? 'var(--ui-accent)' : undefined,
              }}
            >
              {style === 'terminal' ? ASCII_LEVELS[lvl] : null}
            </span>
          ))}
          <span className="text-[10px] text-text-muted">Más</span>
        </div>
      </div>
    </section>
  );
});
