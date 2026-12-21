import { useEffect, useSyncExternalStore } from 'react';

interface StyleMeta {
  id: string;
  label: string;
  badge: string;
  description: string;
}

export const STYLE_CATALOG = [
  { id: 'clay', label: 'Clay cálido', badge: 'Indie', description: 'Arcilla táctil, luz suave y rebote.' },
  { id: 'brutal', label: 'Neo-Brutalismo', badge: 'Brutal', description: 'Bordes duros, grilla y stickers.' },
  { id: 'editorial', label: 'Editorial Swiss', badge: 'Pro', description: 'Serif sobrio y jerarquía clara.' },
  { id: 'glass', label: 'Glass corporativa', badge: 'Pro', description: 'Aurora, blur y precisión SaaS.' },
  { id: 'terminal', label: 'Terminal CRT', badge: 'Técnico', description: 'Mono, scanlines y fósforo.' },
  { id: 'lofi', label: 'Lo-fi analógico', badge: 'Indie', description: 'Papel, grano y sellos.' },
  { id: 'nordic', label: 'Nordic calm', badge: 'Pro', description: 'Neutral sage para sesiones largas.' },
  { id: 'blueprint', label: 'Blueprint', badge: 'Técnico', description: 'Plano, rejilla y anotaciones.' },
  { id: 'pop', label: 'Playful Pop', badge: 'Indie', description: 'Candy rounded y movimiento elástico.' },
  { id: 'noir', label: 'Noir ejecutivo', badge: 'Pro', description: 'Monocromo con acento champagne.' },
  { id: 'synth', label: 'Synthwave', badge: 'Expresivo', description: 'Neón, grilla y glow arcade.' },
] as const satisfies readonly StyleMeta[];

export type StyleId = (typeof STYLE_CATALOG)[number]['id'];
export type ThemeMode = 'dark' | 'light';

interface Appearance {
  style: StyleId;
  theme: ThemeMode;
}

const STYLE_KEY = 'ritmo:style';
const THEME_KEY = 'ritmo:theme';
const LEGACY_THEME_KEY = 'theme';

const DEFAULT_APPEARANCE: Appearance = { style: 'clay', theme: 'dark' };
const FAVICON_VERSION = '1';
const FAVICON_FALLBACK = `/favicon/default.svg?v=${FAVICON_VERSION}`;
const MANIFEST_FALLBACK = '/manifest.webmanifest';
let faviconRequest = 0;
let manifestRequest = 0;
const listeners = new Set<() => void>();

function isStyleId(value: string | null): value is StyleId {
  return value !== null && STYLE_CATALOG.some((item) => item.id === value);
}

function normalizeTheme(value: string | null): ThemeMode | null {
  return value === 'light' || value === 'dark' ? value : null;
}

function readInitial(): Appearance {
  if (typeof window === 'undefined') return DEFAULT_APPEARANCE;

  try {
    const root = document.documentElement;
    const storedStyle = localStorage.getItem(STYLE_KEY);
    const attrStyle = root.getAttribute('data-style');
    const style: StyleId = isStyleId(storedStyle)
      ? storedStyle
      : isStyleId(attrStyle)
        ? attrStyle
        : 'clay';

    const storedTheme = localStorage.getItem(THEME_KEY) ?? localStorage.getItem(LEGACY_THEME_KEY);
    const attrTheme = root.getAttribute('data-theme');
    const theme = normalizeTheme(storedTheme) ?? normalizeTheme(attrTheme) ?? 'dark';

    return { style, theme };
  } catch {
    return DEFAULT_APPEARANCE;
  }
}

let snapshot: Appearance = readInitial();

function emit() {
  for (const listener of listeners) listener();
}

function applyAppearance(next: Appearance) {
  if (typeof document === 'undefined') return;

  const root = document.documentElement;
  root.setAttribute('data-style', next.style);
  root.setAttribute('data-theme', next.theme);

  try {
    localStorage.setItem(STYLE_KEY, next.style);
    localStorage.setItem(THEME_KEY, next.theme);
  } catch {
    // Modo privado: la apariencia sigue aplicada en memoria.
  }

  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (meta) {
    const bg = getComputedStyle(root).getPropertyValue('--ui-bg').trim();
    if (bg) meta.setAttribute('content', bg);
  }

  // Cambiar favicon por estilo
  const links = Array.from(document.querySelectorAll<HTMLLinkElement>('link[rel="icon"], link[rel="apple-touch-icon"]'));
  const request = ++faviconRequest;
  links.forEach((link) => { link.href = FAVICON_FALLBACK; });

  const href = `/favicon/${next.style}.svg?v=${FAVICON_VERSION}`;
  if (typeof fetch !== 'function') return;
  void fetch(href, { method: 'HEAD' })
    .then((response) => {
      const type = response.headers.get('content-type') || '';
      if (!response.ok || !type.includes('image/svg+xml') || request !== faviconRequest) return;
      links.forEach((link) => { link.href = href; });
    })
    .catch(() => {});

  // Cambiar manifest por estilo (PWA)
  const manifest = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
  if (!manifest) return;
  const currentManifestRequest = ++manifestRequest;
  manifest.href = MANIFEST_FALLBACK;

  const manifestHref = `/manifest-${next.style}.webmanifest?v=${FAVICON_VERSION}`;
  if (typeof fetch !== 'function') return;
  void fetch(manifestHref, { method: 'HEAD' })
    .then((response) => {
      const type = response.headers.get('content-type') || '';
      const valid = type.includes('manifest+json') || type.includes('application/json');
      if (!response.ok || !valid || currentManifestRequest !== manifestRequest) return;
      manifest.href = manifestHref;
    })
    .catch(() => {});
}

function updateAppearance(next: Appearance) {
  if (next.style === snapshot.style && next.theme === snapshot.theme) return;
  snapshot = next;
  applyAppearance(snapshot);
  emit();
}

// Exportadas para usar en AppearancePicker y demás
function setAppearanceStyle(style: StyleId) {
  updateAppearance({ ...snapshot, style });
}

function setAppearanceTheme(theme: ThemeMode) {
  updateAppearance({ ...snapshot, theme });
}

function toggleAppearanceTheme() {
  setAppearanceTheme(snapshot.theme === 'dark' ? 'light' : 'dark');
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): Appearance {
  return snapshot;
}

function getServerSnapshot(): Appearance {
  return DEFAULT_APPEARANCE;
}

export function useAppearance() {
  const appearance = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  useEffect(() => {
    applyAppearance(appearance);
  }, [appearance]);

  return { style: appearance.style, theme: appearance.theme };
}

export { setAppearanceStyle, setAppearanceTheme, toggleAppearanceTheme };
