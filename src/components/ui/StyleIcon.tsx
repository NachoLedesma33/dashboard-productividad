import type { CSSProperties } from 'react';
import {
  Bell,
  BellOff,
  Brain,
  Calendar,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock,
  Eye,
  EyeOff,
  FileText,
  Flame,
  Lightbulb,
  ListChecks,
  Moon,
  Palette,
  Pencil,
  Plus,
  Repeat,
  Sparkles,
  Sun,
  Target,
  TrendingUp,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useAppearance, type StyleId } from '@/hooks/useAppearance';
import { cn } from '@/lib/utils';

export type AppIconName =
  | 'sparkles'
  | 'report'
  | 'bell'
  | 'bellOff'
  | 'pencil'
  | 'close'
  | 'plus'
  | 'check'
  | 'flame'
  | 'target'
  | 'calendar'
  | 'calendarDays'
  | 'prev'
  | 'next'
  | 'eye'
  | 'eyeOff'
  | 'repeat'
  | 'circle'
  | 'lightbulb'
  | 'brain'
  | 'trending'
  | 'palette'
  | 'sun'
  | 'moon'
  | 'clock'
  | 'volume'
  | 'volumeOff'
  | 'listChecks';

interface StyleIconProps {
  name: AppIconName;
  className?: string;
  style?: CSSProperties;
  'aria-hidden'?: boolean | 'true' | 'false';
}

const LUCIDE_MAP = {
  sparkles: Sparkles,
  report: FileText,
  bell: Bell,
  bellOff: BellOff,
  pencil: Pencil,
  close: X,
  plus: Plus,
  check: Check,
  flame: Flame,
  target: Target,
  calendar: Calendar,
  calendarDays: CalendarDays,
  prev: ChevronLeft,
  next: ChevronRight,
  eye: Eye,
  eyeOff: EyeOff,
  repeat: Repeat,
  circle: Circle,
  lightbulb: Lightbulb,
  brain: Brain,
  trending: TrendingUp,
  palette: Palette,
  sun: Sun,
  moon: Moon,
  clock: Clock,
  volume: Volume2,
  volumeOff: VolumeX,
  listChecks: ListChecks,
} as const;

const TERMINAL_GLYPHS: Record<AppIconName, string> = {
  sparkles: '*',
  report: '=',
  bell: '!',
  bellOff: '-',
  pencil: '~',
  close: 'x',
  plus: '+',
  check: 'v',
  flame: '^',
  target: 'o',
  calendar: '#',
  calendarDays: '#',
  prev: '<',
  next: '>',
  eye: 'O',
  eyeOff: '/',
  repeat: '@',
  circle: '.',
  lightbulb: '?',
  brain: '&',
  trending: '/',
  palette: '%',
  sun: '*',
  moon: ')',
  clock: ':',
  volume: ')',
  volumeOff: 'x',
  listChecks: '=',
};

// Iconos geometricos custom para blueprint (wireframe tecnico CAD)
function BlueprintIcon({ name, className }: { name: AppIconName; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.35}
      strokeLinecap="square"
      strokeLinejoin="miter"
      className={cn('w-4 h-4 shrink-0', className)}
      aria-hidden="true"
    >
      {/* Marco de plano minimo en esquinas */}
      <path d="M2 5V2h3M19 2h3v3M22 19v3h-3M5 22H2v-3" opacity="0.45" />
      {name === 'sparkles' && <path d="M12 5v14M5 12h14M7.5 7.5l9 9M16.5 7.5l-9 9" />}
      {name === 'report' && <><rect x="6" y="5" width="12" height="14" /><path d="M9 9h6M9 12h6M9 15h4" /></>}
      {name === 'bell' && <><path d="M7 16v-5a5 5 0 0 1 10 0v5l2 2H5l2-2Z" /><path d="M10 18a2 2 0 0 0 4 0" /></>}
      {name === 'bellOff' && <><path d="M7 16v-5a5 5 0 0 1 9-3M17 12v4l2 2H5l2-2" /><path d="M5 5l14 14" /></>}
      {name === 'pencil' && <><path d="M6 18l3-1 9-9-2-2-9 9-1 3Z" /><path d="M14 8l2 2" /></>}
      {name === 'close' && <path d="M7 7l10 10M17 7L7 17" />}
      {name === 'plus' && <path d="M12 6v12M6 12h12" />}
      {name === 'check' && <path d="M6 12l4 4 8-8" />}
      {name === 'flame' && <path d="M12 5l5 7-2 7H9l-2-7 5-7Z" />}
      {name === 'target' && <><circle cx="12" cy="12" r="6" /><circle cx="12" cy="12" r="2" /><path d="M12 4v3M12 17v3M4 12h3M17 12h3" /></>}
      {(name === 'calendar' || name === 'calendarDays') && <><rect x="5" y="6" width="14" height="13" /><path d="M5 10h14M9 4v3M15 4v3M9 13h2M13 13h2M9 16h2" /></>}
      {name === 'prev' && <path d="M15 6l-6 6 6 6" />}
      {name === 'next' && <path d="M9 6l6 6-6 6" />}
      {name === 'eye' && <><path d="M4 12l4-4h8l4 4-4 4H8l-4-4Z" /><rect x="10.5" y="10.5" width="3" height="3" /></>}
      {name === 'eyeOff' && <><path d="M4 12l4-4h8l4 4-4 4H8l-4-4Z" /><path d="M5 5l14 14" /></>}
      {name === 'repeat' && <><path d="M6 9h11l-2-2M18 15H7l2 2" /><path d="M6 9v3M18 15v-3" /></>}
      {name === 'circle' && <rect x="7" y="7" width="10" height="10" strokeDasharray="2 2" />}
      {name === 'lightbulb' && <><path d="M9 17h6M10 19h4M12 5l4 4-2 5h-4L8 9l4-4Z" /></>}
      {name === 'brain' && <><rect x="6" y="6" width="12" height="12" /><path d="M12 6v12M6 12h12" strokeDasharray="2 2" /></>}
      {name === 'trending' && <path d="M5 17l5-5 4 3 5-7M15 8h4v4" />}
      {name === 'palette' && <><polygon points="12,5 19,12 12,19 5,12" /><circle cx="12" cy="12" r="2" /></>}
      {name === 'sun' && <><rect x="9" y="9" width="6" height="6" /><path d="M12 4v3M12 17v3M4 12h3M17 12h3" /></>}
      {name === 'moon' && <path d="M15 5a7 7 0 1 0 4 12 6 6 0 0 1-4-12Z" />}
      {name === 'clock' && <><rect x="5" y="5" width="14" height="14" /><path d="M12 8v4l3 2" /></>}
      {name === 'volume' && <><path d="M6 10h3l4-3v10l-4-3H6v-4Z" /><path d="M16 9v6M18 7v10" /></>}
      {name === 'volumeOff' && <><path d="M6 10h3l4-3v10l-4-3H6v-4Z" /><path d="M16 9l4 6M20 9l-4 6" /></>}
      {name === 'listChecks' && <><path d="M6 8h2v2H6zM11 9h7M6 14h2v2H6zM11 15h7" /></>}
    </svg>
  );
}

// Iconos geometricos sharp para noir (elegancia arquitectonica ultra-fina)
function NoirIcon({ name, className }: { name: AppIconName; className?: string }) {
  const Icon = LUCIDE_MAP[name];
  return (
    <Icon
      className={cn('w-4 h-4 shrink-0', className)}
      strokeWidth={1.15}
      absoluteStrokeWidth={false}
      aria-hidden="true"
    />
  );
}

// Iconos geometricos con sombra rigida para brutal
function BrutalIcon({ name, className }: { name: AppIconName; className?: string }) {
  const Icon = LUCIDE_MAP[name];
  return (
    <Icon
      className={cn('w-4 h-4 shrink-0', className)}
      strokeWidth={2.75}
      strokeLinecap="square"
      strokeLinejoin="miter"
      aria-hidden="true"
    />
  );
}

function getStrokeConfig(style: StyleId): { strokeWidth: number; extraClass: string } {
  switch (style) {
    case 'clay':
      return { strokeWidth: 2.1, extraClass: 'icon-clay' };
    case 'editorial':
      return { strokeWidth: 1.2, extraClass: 'opacity-85' };
    case 'glass':
      return { strokeWidth: 1.75, extraClass: 'drop-shadow-[0_0_6px_color-mix(in_srgb,currentColor_25%,transparent)]' };
    case 'lofi':
      return { strokeWidth: 1.7, extraClass: 'opacity-90 -rotate-[2deg]' };
    case 'nordic':
      return { strokeWidth: 1.4, extraClass: 'opacity-85' };
    case 'pop':
      return { strokeWidth: 2.6, extraClass: 'scale-[1.06]' };
    case 'synth':
      return { strokeWidth: 1.85, extraClass: 'drop-shadow-[0_0_6px_var(--ui-accent-2)]' };
    default:
      return { strokeWidth: 1.9, extraClass: '' };
  }
}

export function StyleIcon({ name, className, style: inlineStyle, 'aria-hidden': ariaHidden = true }: StyleIconProps) {
  const { style } = useAppearance();

  if (style === 'terminal') {
    return (
      <span
        className={cn(
          'inline-flex items-center justify-center font-mono text-[0.78em] leading-none font-bold select-none shrink-0',
          className,
        )}
        style={inlineStyle}
        aria-hidden={ariaHidden}
      >
        [{TERMINAL_GLYPHS[name]}]
      </span>
    );
  }

  if (style === 'blueprint') {
    return <BlueprintIcon name={name} className={className} />;
  }

  if (style === 'brutal') {
    return <BrutalIcon name={name} className={className} />;
  }

  if (style === 'noir') {
    return <NoirIcon name={name} className={className} />;
  }

  const Icon = LUCIDE_MAP[name];
  const cfg = getStrokeConfig(style);
  const fillProp =
    style === 'pop' && (name === 'flame' || name === 'sparkles' || name === 'circle')
      ? 'currentColor'
      : 'none';

  return (
    <Icon
      className={cn('w-4 h-4 shrink-0', cfg.extraClass, className)}
      strokeWidth={cfg.strokeWidth}
      fill={fillProp}
      style={inlineStyle}
      aria-hidden={ariaHidden}
    />
  );
}
