import { useState } from 'react';
import { Check, Moon, Palette, Sun } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  STYLE_CATALOG,
  type StyleId,
  type ThemeMode,
  useAppearance,
} from '@/hooks/useAppearance';
import { cn } from '@/lib/utils';

function ThemeButton({
  styleId,
  mode,
  activeStyle,
  activeTheme,
  onSelect,
}: {
  styleId: StyleId;
  mode: ThemeMode;
  activeStyle: StyleId;
  activeTheme: ThemeMode;
  onSelect: (style: StyleId, theme: ThemeMode) => void;
}) {
  const isActive = activeStyle === styleId && activeTheme === mode;
  const Icon = mode === 'light' ? Sun : Moon;

  return (
    <button
      type="button"
      onClick={() => onSelect(styleId, mode)}
      aria-label={`${mode === 'light' ? 'Tema claro' : 'Tema oscuro'} para ${styleId}`}
      aria-pressed={isActive}
      className={cn(
        'flex h-9 w-9 items-center justify-center rounded-lg border transition-colors',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
        isActive
          ? 'border-accent bg-accent-soft text-accent'
          : 'border-border text-text-muted hover:text-accent',
      )}
    >
      <Icon className="h-4 w-4" aria-hidden="true" />
    </button>
  );
}

export function AppearancePicker() {
  const { style, theme, setStyle, setTheme } = useAppearance();
  const [open, setOpen] = useState(false);

  const select = (styleId: StyleId, mode: ThemeMode) => {
    setStyle(styleId);
    setTheme(mode);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          aria-label="Elegir apariencia"
          className="fixed bottom-6 left-6 z-[9999] flex h-11 w-11 items-center justify-center transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          style={{
            background: 'var(--ui-button)',
            color: 'var(--ui-button-text)',
            boxShadow: 'var(--ui-button-shadow)',
            borderRadius: 'var(--ui-radius)',
          }}
        >
          <Palette className="h-5 w-5" aria-hidden="true" />
        </button>
      </DialogTrigger>

      <DialogContent className="max-w-4xl">
        <DialogHeader>
          <DialogTitle>Tu entorno, a tu manera</DialogTitle>
          <DialogDescription>
            Elegí estilo y modo. La preferencia se guarda en este dispositivo y no afecta tus datos.
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {STYLE_CATALOG.map((item) => {
            const isActive = style === item.id;

            return (
              <div
                key={item.id}
                className={cn(
                  'surface-card p-4',
                  isActive && 'ring-2 ring-accent ring-offset-2 ring-offset-[var(--ui-bg)]',
                )}
              >
                <div
                  data-preview={item.id}
                  className="flex h-14 items-end gap-1.5 rounded-lg p-2"
                  style={{ background: 'var(--preview-bg)' }}
                  aria-hidden="true"
                >
                  <span
                    className="h-full w-1/3 rounded"
                    style={{ background: 'var(--preview-surface)' }}
                  />
                  <span
                    className="h-2/3 w-1/4 rounded"
                    style={{ background: 'var(--preview-accent)' }}
                  />
                  <span
                    className="h-1/3 flex-1 rounded"
                    style={{ background: 'var(--preview-accent)', opacity: 0.45 }}
                  />
                </div>

                <div className="mt-3 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-text-primary">{item.label}</p>
                    <p className="text-[11px] uppercase tracking-wide text-text-muted">{item.badge}</p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <ThemeButton
                      styleId={item.id}
                      mode="light"
                      activeStyle={style}
                      activeTheme={theme}
                      onSelect={select}
                    />
                    <ThemeButton
                      styleId={item.id}
                      mode="dark"
                      activeStyle={style}
                      activeTheme={theme}
                      onSelect={select}
                    />
                  </div>
                </div>

                <p className="mt-2 min-h-[2.5rem] text-xs text-text-secondary">{item.description}</p>

                <button
                  type="button"
                  onClick={() => setStyle(item.id)}
                  aria-pressed={isActive}
                  className={cn(
                    'mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                    isActive
                      ? 'border-accent bg-accent-soft text-accent'
                      : 'border-border text-text-secondary hover:text-accent',
                  )}
                >
                  {isActive && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                  {isActive ? 'Estilo activo' : 'Usar estilo'}
                </button>
              </div>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}
