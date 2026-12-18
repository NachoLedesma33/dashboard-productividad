import { useAppearance, STYLE_CATALOG } from '@/hooks/useAppearance';
import { STYLE_DESIGN_META } from '@/lib/styleMeta';
import { StyleIcon } from '@/components/ui/StyleIcon';

export function AppFooter() {
  const { style, theme } = useAppearance();
  const meta = STYLE_DESIGN_META[style];
  const styleLabel = STYLE_CATALOG.find((s) => s.id === style)?.label ?? style;
  const year = new Date().getFullYear();

  if (style === 'terminal') {
    return (
      <footer className="mt-14 pb-20 sm:pb-6 animate-slide-in" style={{ animationDelay: '0.3s' }}>
        <div className="border border-accent/60 bg-surface px-4 py-3 font-mono text-xs flex flex-wrap items-center justify-between gap-2 text-accent">
          <div className="flex items-center gap-2">
            <span className="terminal-cursor inline-block w-2 h-3.5 bg-accent" aria-hidden="true" />
            <span>{meta.footerLeft}</span>
          </div>
          <span className="opacity-80">
            [{theme.toUpperCase()}] · {meta.footerRight} · {year}
          </span>
        </div>
      </footer>
    );
  }

  if (style === 'brutal') {
    return (
      <footer className="mt-14 pb-20 sm:pb-6 animate-slide-in" style={{ animationDelay: '0.3s' }}>
        <div className="border-[3px] border-[var(--ui-border)] bg-accent-2 text-[#111111] shadow-[6px_6px_0_var(--ui-border)] px-5 py-4 flex flex-wrap items-center justify-between gap-3">
          <span className="font-display text-sm uppercase tracking-wide">{meta.footerLeft}</span>
          <span className="bg-[#111111] text-white px-2.5 py-1 text-[11px] font-black uppercase tracking-wider">
            {year} // {meta.footerRight}
          </span>
        </div>
      </footer>
    );
  }

  if (style === 'editorial') {
    return (
      <footer className="mt-16 pb-20 sm:pb-8 animate-slide-in" style={{ animationDelay: '0.3s' }}>
        <div className="border-t-2 border-[var(--ui-text)] pt-5 flex flex-col sm:flex-row items-center justify-between gap-2">
          <p className="font-display italic text-base text-text-primary">{meta.footerLeft}</p>
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-text-muted">
            {meta.footerRight} · {year}
          </p>
        </div>
      </footer>
    );
  }

  if (style === 'blueprint') {
    return (
      <footer className="mt-14 pb-20 sm:pb-6 animate-slide-in" style={{ animationDelay: '0.3s' }}>
        <div className="border border-dashed border-accent/60 bg-surface px-4 py-3 grid grid-cols-1 sm:grid-cols-3 gap-2 font-mono text-[11px] text-accent">
          <span>[01] {meta.footerLeft}</span>
          <span className="sm:text-center text-text-secondary">STYLE: {style.toUpperCase()} / {theme.toUpperCase()}</span>
          <span className="sm:text-right text-text-muted">{meta.footerRight} · {year}</span>
        </div>
      </footer>
    );
  }

  if (style === 'noir') {
    return (
      <footer className="mt-16 pb-20 sm:pb-8 animate-slide-in" style={{ animationDelay: '0.3s' }}>
        <div className="border-t border-accent/40 pt-6 flex flex-col items-center gap-1.5 text-center">
          <p className="font-display text-lg tracking-[0.18em] text-accent uppercase">En Ritmo</p>
          <p className="text-[11px] tracking-[0.22em] text-text-muted uppercase">
            {meta.footerRight} · {year}
          </p>
        </div>
      </footer>
    );
  }

  if (style === 'synth') {
    return (
      <footer className="mt-14 pb-20 sm:pb-6 animate-slide-in" style={{ animationDelay: '0.3s' }}>
        <div
          className="border border-accent/60 rounded-lg bg-surface px-5 py-3.5 flex flex-wrap items-center justify-between gap-2"
          style={{ boxShadow: '0 0 22px color-mix(in srgb, var(--ui-accent) 22%, transparent)' }}
        >
          <div className="flex items-center gap-2 font-display text-xs tracking-[0.14em] text-accent-2">
            <StyleIcon name="sparkles" className="w-3.5 h-3.5" />
            <span>{meta.footerLeft}</span>
          </div>
          <span className="font-display text-[10px] tracking-[0.16em] text-text-muted">
            {meta.footerRight} · {styleLabel.toUpperCase()}
          </span>
        </div>
      </footer>
    );
  }

  if (style === 'lofi') {
    return (
      <footer className="mt-14 pb-20 sm:pb-6 animate-slide-in" style={{ animationDelay: '0.3s' }}>
        <div className="border border-dashed border-border rounded-md bg-surface px-5 py-4 flex flex-wrap items-center justify-between gap-2 -rotate-[0.3deg]">
          <span className="text-lg text-accent" style={{ fontFamily: 'var(--ui-font-accent)' }}>
            {meta.footerLeft} — {year}
          </span>
          <span className="text-xs text-text-muted">{meta.footerRight}</span>
        </div>
      </footer>
    );
  }

  if (style === 'glass') {
    return (
      <footer className="mt-14 pb-20 sm:pb-6 animate-slide-in" style={{ animationDelay: '0.3s' }}>
        <div className="surface-card rounded-full px-6 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-text-primary font-medium">
            <span className="w-2 h-2 rounded-full bg-success" aria-hidden="true" />
            <span>{meta.footerLeft}</span>
          </div>
          <span className="text-text-muted">
            {meta.footerRight} · {year}
          </span>
        </div>
      </footer>
    );
  }

  if (style === 'pop') {
    return (
      <footer className="mt-14 pb-20 sm:pb-6 animate-slide-in" style={{ animationDelay: '0.3s' }}>
        <div className="surface-card rounded-full px-6 py-3.5 flex flex-wrap items-center justify-center gap-3 text-sm font-semibold">
          <span className="px-3 py-1 rounded-full bg-accent text-[var(--ui-on-accent)] text-xs">
            {styleLabel}
          </span>
          <span className="text-text-primary">{meta.footerLeft}</span>
          <span className="text-text-muted">· {year}</span>
        </div>
      </footer>
    );
  }

  if (style === 'nordic') {
    return (
      <footer className="mt-16 pb-20 sm:pb-8 animate-slide-in" style={{ animationDelay: '0.3s' }}>
        <div className="border-t border-border pt-5 flex flex-wrap items-center justify-between gap-2 text-xs text-text-muted">
          <span>{meta.footerLeft}</span>
          <span>{meta.footerRight} · {year}</span>
        </div>
      </footer>
    );
  }

  // Default: clay
  return (
    <footer className="mt-16 pb-20 sm:pb-6 animate-slide-in" style={{ animationDelay: '0.3s' }}>
      <div className="surface-card p-5 text-center clip-pebble flex flex-col sm:flex-row items-center justify-between gap-2 px-6">
        <p className="text-sm font-medium text-text-secondary">{meta.footerLeft} © {year}</p>
        <p className="text-xs text-text-muted">{meta.footerRight}</p>
      </div>
    </footer>
  );
}
