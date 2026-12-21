import { useState } from 'react';
import { StyleIcon } from '@/components/ui/StyleIcon';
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
  setAppearanceStyle,
  setAppearanceTheme,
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
  const iconName = mode === 'light' ? 'sun' : 'moon';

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
      <StyleIcon name={iconName} className="h-4 w-4" aria-hidden="true" />
    </button>
  );
}

export function AppearancePicker() {
  const { style, theme } = useAppearance();
  const [open, setOpen] = useState(false);

  const select = (styleId: StyleId, mode: ThemeMode) => {
    setAppearanceStyle(styleId);
    setAppearanceTheme(mode);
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
          <StyleIcon name="palette" className="h-5 w-5" aria-hidden="true" />
        </button>
      </DialogTrigger>

      <DialogContent className="max-w-[1280px]">
        <DialogHeader>
          <DialogTitle>Tu entorno, a tu manera</DialogTitle>
          <DialogDescription>
            Elegí estilo y modo. La preferencia se guarda en este dispositivo y no afecta tus datos.
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {STYLE_CATALOG.map((item) => {
            const isActive = style === item.id;

            return (
              <div
                key={item.id}
                className={cn(
                  'surface-card p-4 sm:p-5 flex flex-col',
                  isActive && 'ring-2 ring-accent ring-offset-2 ring-offset-[var(--ui-bg)]',
                )}
              >
                <div
                  data-preview={item.id}
                  className="flex h-16 items-end gap-2 p-2.5"
                  style={{
                    background: 'var(--preview-bg)',
                    border: '1px solid var(--preview-border)',
                    borderRadius: 'var(--preview-radius)',
                  }}
                  aria-hidden="true"
                >
                  <span
                    className="h-full w-1/3"
                    style={{
                      background: 'var(--preview-surface)',
                      border: '1px solid var(--preview-border)',
                      borderRadius: 'calc(var(--preview-radius) * 0.5)',
                    }}
                  />
                  <span
                    className="h-2/3 w-1/4"
                    style={{
                      background: 'var(--preview-accent)',
                      borderRadius: 'calc(var(--preview-radius) * 0.5)',
                    }}
                  />
                  <div className="flex-1 flex flex-col gap-1 justify-end h-full">
                    <span
                      className="h-2 w-full"
                      style={{
                        background: 'var(--preview-accent)',
                        opacity: 0.75,
                        borderRadius: 'calc(var(--preview-radius) * 0.5)',
                      }}
                    />
                    <span
                      className="h-2 w-2/3"
                      style={{
                        background: 'var(--preview-surface)',
                        borderRadius: 'calc(var(--preview-radius) * 0.5)',
                      }}
                    />
                  </div>
                </div>

                <div className="mt-3 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold leading-snug text-text-primary">{item.label}</p>
                    <p className="mt-0.5 text-[11px] uppercase tracking-wide text-text-muted">{item.badge}</p>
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

                <p className="mt-2.5 flex-1 text-xs leading-relaxed text-text-secondary">{item.description}</p>

                <button
                  type="button"
                  onClick={() => setAppearanceStyle(item.id)}
                  aria-pressed={isActive}
                  className={cn(
                    'mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                    isActive
                      ? 'border-accent bg-accent-soft text-accent'
                      : 'border-border text-text-secondary hover:text-accent',
                  )}
                >
                  {isActive && <StyleIcon name="check" className="h-3.5 w-3.5" aria-hidden="true" />}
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
