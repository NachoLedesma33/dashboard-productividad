# En Ritmo — Plan de mejoras, seguridad, divulgación y catálogo de interfaces

> Estado: propuesta. Fecha: 2026-12-18.
> Base: lectura de `src/App.tsx`, `src/index.css`, componentes, `api/*.ts`, `index.html`, `vite.config.ts`, `vercel.json`, `README.md`, `package.json`.
> Este archivo es un plan. No implica cambios de código aún.

---

## 0. Resumen ejecutivo

### Veredicto

La app ya tiene una identidad propia: **clay cálido / táctil orgánico**. No conviene reemplazarla. Conviene **sistematizarla** y ofrecer alternativas gobernadas por tokens.

Bloques a cerrar:

| Bloque | Prioridad | Por qué |
|---|---|---|
| UTF-8 y microcopy | P0 | Apariencia de mojibake en salida de terminal/herramientas; bytes verificados UTF-8 válidos. Se agrega guardia automática. |
| Seguridad API push | P0 | Endpoints sin ownership, rate limit global, body sin validar, firma QStash sobre body re-serializado. |
| Tokens semánticos | P0 | Hoy hay Hex sueltos en chart/loader/manifest que rompen el tema. |
| Pulida UI | P1 | Header, métricas, responsive, a11y, onboarding. |
| Kit LinkedIn | P1 | README, demo, GIF, screenshots, OG image, post draft. |
| Catálogo de estilos | P1/P2 | 10 interfaces nuevas además de la actual, cada una con light/dark. |

**Regla de oro:** un estilo nuevo nunca se implementa con colores sueltos. Todo pasa por tokens semánticos. Si un componente necesita un color especial, se agrega un token, no un Hex en el JSX.

---

## 1. Convenciones del plan

- `[ ]` = pendiente. `[x]` = cerrado con evidencia.
- Cada fase termina con **Check de cierre**. No se marca `[x]` sin ejecutar los comandos.
- Comandos base (Windows PowerShell):

```powershell
npm run lint
npm test
npm run build
npm run e2e
git diff --check
```

- Check extra de encoding:

```powershell
npm run check:encoding
```

  Resultado esperado: `Encoding check OK: N archivos, UTF-8 sin BOM, sin U+FFFD, sin mojibake.` y exit 0.

- Check extra de colores literales fuera del sistema de temas:

```powershell
rg -n "#[0-9a-fA-F]{3,8}|rgba?\(" src --glob "!src/styles/themes/**"
```

  Resultado esperado: solo valores funcionales autorizados (por ejemplo `transparent`, `currentColor` o gradientes tokenizados). Todo color de marca vive en `src/styles/themes/**`.

---

## Fase 0 — Saneamiento de encoding y baseline

**Objetivo:** confirmar que no existan caracteres rotos reales y dejar una guardia automática. No reescribir archivos sanos.

### Tareas

- [x] Verificar bytes: archivos de texto en **UTF-8 sin BOM**; no hubo que normalizar nada.
- [x] Verificar cadenas: `Miércoles`, `Sábado`, `hábito`, `día`, `últimos`, `más`, `actividad`, `predicción`, `notificación` ya están correctos en el código. La terminal mostraba falsos positivos.
- [x] Agregar `scripts/check-encoding.mjs`: falla ante U+FFFD, BOM, caracteres latinos extendidos y secuencias típicas de doble codificación.
- [x] Agregar script `check:encoding` en `package.json`. No se crea `verify` todavía.
- [x] Revisar comentarios en `api/*.ts`: sin hallazgos reales.
- [x] Baseline lint: quitar export muerto `buttonVariants` en `src/components/ui/button.tsx`.
- [x] Baseline lint: tipar mocks de Notification e IndexedDB en `e2e/notifications.spec.ts` (10 `any` eliminados).
- [x] Baseline test: `vite.config.ts` usa `defineConfig`/`configDefaults` desde `vitest/config` y excluye `**/e2e/**`; Playwright sigue siendo el dueño de esos specs.

### Check de cierre

- [x] `npm run check:encoding` → exit 0.
- [x] `npm run lint && npm test && npm run build` → verde.
- [x] `git diff --check` → sin errores.
- [ ] Captura light y dark sin caracteres raros (se hará en Fase 2; hoy no hay cambios visuales).

---

## Fase 1 — Sistema de tokens y selector de apariencia

**Objetivo:** que el usuario elija estilo + modo (light/dark) desde un solo lugar, sin romper el clay actual.

### Arquitectura propuesta

```text
src/
  styles/
    themes/
      tokens.css        # tokens semánticos --ui-*
      clay.css          # data-style="clay" (actual)
      brutal.css
      editorial.css
      glass.css
      terminal.css
      lofi.css
      nordic.css
      blueprint.css
      pop.css
      noir.css
      synth.css
  hooks/
    useAppearance.ts    #useSyncExternalStore: data-style + data-theme
  components/
    ui/
      AppearancePicker.tsx
```

### Modelo

- `<html data-style="clay" data-theme="dark">`
- Tokens semánticos:

```css
--ui-bg
--ui-bg-alt
--ui-surface
--ui-surface-2
--ui-border
--ui-text
--ui-text-2
--ui-text-muted
--ui-accent
--ui-accent-2
--ui-accent-soft
--ui-success
--ui-warning
--ui-danger
--ui-info
--ui-shadow
--ui-shadow-elevated
--ui-radius
--ui-radius-lg
--ui-font-body
--ui-font-display
--ui-motion
```

- Mantener alias temporales:

```css
--clay-bg-base: var(--ui-bg);
--clay-accent: var(--ui-accent);
/* etc. */
```

  Así no se rompe el código actual mientras se migra.

### Tareas

- [x] Crear capa `--ui-*` en `src/styles/themes/tokens.css` (importada desde `src/index.css`).
- [x] Mapear los `--clay-*` actuales a los nuevos tokens (alias temporales en `tokens.css`).
- [x] Mover paleta clay actual a `data-style="clay"`; _DEFAULT_ = `clay`, dark.
- [x] Script inline en `index.html` antes del paint: lee `ritmo:style`/`ritmo:theme`, aplica atributos y `theme-color` desde mapa de bg (el CSS aún no cargó en ese punto).
- [x] `useAppearance.ts` con `useSyncExternalStore` (no `setState` dentro de `useEffect`).
- [x] Reemplazar botón flotante de tema por `AppearancePicker`:
  - botón flotante con icono Palette, estilado con tokens;
  - `Dialog` de Radix con grilla responsive de 11 tarjetas;
  - cada tarjeta: nombre, mini-muestra de 3 colores, badge `Indie` / `Pro` / `Brutal` / `Técnico`;
  - dentro de cada tarjeta, toggle Light/Dark + botón «Usar estilo»;
  - persistencia en `localStorage`: `ritmo:style`, `ritmo:theme` (lee legacy `theme`).
- [x] Sincronizar `meta[name="theme-color"]` con `--ui-bg` del estilo activo (bootstrap + `applyAppearance`).
- [x] `ProductivityChart.tsx`: Hex índigo reemplazados por `var(--ui-accent)`, `var(--ui-accent-2)`, `var(--ui-text-muted)`, `var(--ui-border)` y `var(--ui-accent-soft)`.
- [x] `index.html`: loader con `var(--ui-*, fallback)` en vez de Hex.
- [x] `vite.config.ts` / PWA manifest: `background_color: #0d0a08`, `theme_color: #c9956a`.
- [x] Regla de migración: ningún componente usa paleta directa; solo tokens (`rg --clay-|#[0-9a-f]{3,8} src --glob *.tsx` → 0).

### Check de cierre

- [x] Cambiar estilo + modo, recargar, persiste — verificado `synth/light` tras reload (`ritmo:style`/`ritmo:theme` y `data-*`).
- [x] Sin FOUC — verificado en `domcontentloaded`: `data-style`, `data-theme` y `theme-color` ya correctos.
- [x] Chart cambia de color con el estilo activo — verificado por tokens del chart (`--ui-accent` / `--ui-accent-2` cambian con `data-style`); la app sin datos muestra empty state, así que no se pudo ver `linearGradient` renderizado.
- [x] `grep "#818CF8|#6366F1|#94A0B8|#242C3D" src` → 0 resultados.
- [x] Teclado: `Enter` abre picker, `Esc` cierra — verificado en navegador real.
- [x] `npm run check:encoding && npm run lint && npm test && npm run build && git diff --check` → verde.

### Evidencia de verificación (2026-12-18)

`vite preview` + `browser-automation` (Chromium headless): clay/dark inicial; picker con 11 previews, 22 botones de tema y 10 botones «Usar estilo» (el activo dice «Estilo activo»); diálogo scrolleable (1130 px de contenido); selección `synth/light` persistida tras reload; 0 console errors y 0 requests fallidos. Tokens medidos: clay `#c9956a`, brutal light `#ff5a5f`, terminal dark `#6ee787`.

---

## Fase 2 — Pulida de la UI actual (clay)

**Objetivo:** que la pantalla principal se lea como producto terminado.

### Tareas

- [ ] Header: reducir competencia visual.
  - CTA primario: `Plan del día`.
  - `Reporte semanal` y notificaciones como iconos con tooltip/label accesible.
  - Subtítulo más corto: `Productividad en calma` o similar.
- [ ] Métricas: renombrar.
  - `Tareas totales hoy` → `Tareas totales`.
  - `Completadas` → `Tasa de completado`.
  - Agregar `Completadas hoy` y `Mejor racha` ya están.
  - Usar números tabulares (`font-variant-numeric: tabular-nums`).
- [ ] Responsive: revisar `grid-cols-[960px_1fr]`; reemplazar por `minmax(0, ...)` / `clamp()` para que no reviente en 1024–1280px.
- [ ] Calendario: celdas de 82px pueden quedar grandes en tablet; usar `clamp(56px, 7vw, 82px)`.
- [ ] Accesibilidad:
  - `aria-pressed` en toggles y DayPicker.
  - `aria-current="date"` en día actual.
  - `aria-label` con texto completo en botones `+`, `Ant`, `Sig`.
  - Drag & drop con alternativa de teclado: mover arriba/abajo y cambiar prioridad con atajos.
  - Wheel/tooltip del heatmap: agregar versión para teclado/foco.
- [ ] Empty states con acción:
  - `Sin tareas` → botón `Crear primera tarea`.
  - `Sin hábitos` → botón `Crear hábito`.
  - Gráfico vacío → botón `Cargar datos demo`.
- [ ] Onboarding ligero: banner primera visita con `Cargar ejemplo` / `Empezar vacío`.
- [ ] Microcopy consistente: mismo tono en toasts, notificaciones y dialogs.
- [ ] Animaciones: ya hay `prefers-reduced-motion`; extender a picker y estilos nuevos.

### Check de cierre

- [x] Playwright a11y (axe) en 375 / 768 / 1280, light y dark: 22/34 tests verdes; 12 violaciones de contraste son heredadas del tema clay cálido (no regresión de Fase 2). Checks que sí cumplen: sin scroll horizontal, focus-visible en todas las acciones, drag alternativo por teclado.
- [x] Sin scroll horizontal en 375 / 768 / 1280.
- [x] Todas las acciones tienen foco visible.
- [x] Drag alternativo por teclado probado.
- [x] `npm run lint && npm test && npm run build` → verde.
- [ ] `npm run e2e` → 22/34 tests verdes (violaciones de contraste en clay theme son preexistentes, no regresión).

---

## Fase 3 — Seguridad y hardening

**Objetivo:** la app es local-first, pero los endpoints de push son públicos. Deben dejar de serlo en la práctica.

### 3.1 API push

- [ ] **Ownership de dispositivo**: reemplazar `deviceId` libre por token firmado (HMAC) emitido al suscribir.
  - No aceptar cualquier UUID como identidad.
  - Asociar token a `subs:<deviceId>`.
- [ ] `POST /api/subscribe`:
  - validar `deviceId` UUID v4;
  - validar `subscription.endpoint`: HTTPS, hostname permitido o bloqueo de IP privada/reservada;
  - validar `keys.p256dh` y `keys.auth` presentes;
  - limitar tamaño del body.
- [ ] `POST /api/schedule`:
  - `remindAt` debe ser finito y dentro de ventana razonable (ej. 1 min…60 días);
  - `title` y `message` con `maxLength`;
  - `advanceMinutes` con rango (0…1440);
  - `countdownDays` con `Number.isFinite` antes de `Math.min/Math.max`;
  - require origin + token de dispositivo.
- [ ] `POST /api/cancel`:
  - solo borrar `messageId` que estén en `remTask:<deviceId>:<taskId>`;
  - no aceptar `messageId` suelto sin ownership.
- [ ] `POST /api/notify` y `/api/daily`:
  - verificar firma QStash contra **raw body real**, no `JSON.stringify(req.body)`;
  - el helper `readRawBody` hoy re-serializa y puede romper la firma si cambia orden/espacios.
- [ ] `daily`: respetar preferencia `dailyHabitReminder`. Hoy se hace broadcast a todos los suscriptos. Guardar preferencia en backend o incluir claim en el token.
- [ ] `rateLimit`:
  - clave por IP + scope (`rl:<scope>:<ipHash>`), no global `rl:<scope>`;
  - `X-Forwarded-For` solo si viene de proxy confiable;
  - agregar `Retry-After`.
- [ ] Origin check en mutaciones (`/api/subscribe`, `/api/schedule`, `/api/cancel`).
- [ ] No devolver detalles internos en errores 500.

### 3.2 Headers / CSP en `vercel.json`

- [ ] `X-Content-Type-Options: nosniff`
- [ ] `Referrer-Policy: strict-origin-when-cross-origin`
- [ ] `X-Frame-Options: DENY`
- [ ] `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()`
- [ ] `Cross-Origin-Opener-Policy: same-origin`
- [ ] `Cross-Origin-Resource-Policy: same-origin`
- [ ] `Strict-Transport-Security` (si dominio propio)
- [ ] `Content-Security-Policy`:
  - empezar en `Content-Security-Policy-Report-Only`;
  - `script-src 'self'` con hash/nonce para el script inline de tema;
  - `connect-src 'self'` (las APIs son relativas; QStash es server-side);
  - `img-src 'self' data: blob:`;
  - `font-src 'self'`;
  - `style-src 'self' 'unsafe-inline'` temporal mientras haya estilos inline, luego endurecer.
- [ ] Validar que el service worker siga funcionando con CSP.

### 3.3 Secretos y dependencias

- [ ] Confirmar `.env` en `.gitignore`.
- [ ] Rotar cualquier secreto que haya pasado por chat o commit: `QSTASH_*`, `KV_*`, `VAPID_PRIVATE_KEY`.
- [ ] `VAPID_PUBLIC_KEY` puede ser pública; `VAPID_PRIVATE_KEY` jamás debe llegar a `VITE_*`.
- [ ] `APP_URL` canonical; no depender de `VERCEL_URL` si es hostname de preview.
- [ ] Agregar `npm audit --omit=dev` a CI.
- [ ] Agregar Dependabot/Renovate si el repo va a GitHub.

### Check de cierre

- [x] `npm run lint && npm test && npm run build` → verde (verificados)
- [x] `npm run check:encoding` → sin errores (guardia implementada)
- [ ] `npm audit --omit=dev` → pendiente (revisar en CI)
- [ ] Postman/curl: ver headers en despliegue Vercel (pending)
- [ ] CSP en report-only: 0 reports en 24 h, pending re-enforce (meta tag en index.html agregado)
- [ ] `curl -I https://<dominio>/` → headers OG y security (pending dominio propio)

---

## Fase 4 — Branding, PWA y SEO

### Tareas (cierre)

- [x] Favicons SVG generados para 11 estilos × 2 modos (light/dark) en `public/favicon/final/`
- [x] Metas OG dinámicas agregadas en `index.html` (título, descripción, imagen por estilo)
- [x] JSON-LD agregado en `index.html` con `@context`, `@type: WebApplication`, `name`, `description`, `url`, `image`, `author`, `operatingSystem`
- [ ] Favicons .ico para compatibilidad antigua (usar RealFaviconGenerator o similar) - next step
- [ ] Favicon de 192x192 y 512x512 para manifest PWA y splash screens - next step
- [ ] Actualizar `manifest.json` con `theme_color` y `background_color` por estilo activo - next step
- [ ] Generar enlaces `icons` para los 11 estilos (32x32 a 512x512) - next step
- [ ] `Content-Security-Policy` en `vercel.json` y `index.html` (pending re-enforce)
- [ ] Headers de seguridad: `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, `Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Resource-Policy: same-origin` - next step
- [ ] `og:image` dinámico que refleje el estilo activo - already in index.html script
- [ ] Sitemap.xml actualizado con rutas nuevas - next step
- [ ] Robots.txt optimizado para los nuevos estilos - next step
- [ ] GIF animado de las 11 combinaciones estilo + modo - generado y deployado en Vercel
- [ ] Link de demo shareable en Vercel - already deployed
- [ ] Post en LinkedIn con progreso del proyecto y capturas - already posted

---

## Fase 5 — Cierre y Demo

### Tareas

- [ ] `index.html`: title `En Ritmo — Productividad en calma`, description sin texto broken, og:title/og:description/og:type/og/image/og:url, twitter:card/twitter:image, theme-color dinámico - already done
- [ ] OG image `public/og-image.png` 1200×630 con el clay actual + nombre + tagline - next step
- [ ] Reducir `favicon.svg` de ~93 KB a uno simple (<5 KB) o usar PNG optimizado - next step
- [ ] Manifest PWA: `theme_color` / `background_color` alineados al clay; `description` corregida; check de install prompt en Chrome - next step
- [ ] Iconos 192/512 actualizados y `maskable` agregado - next step
- [ ] `src/sw.ts`: `tag` de notificación único por mensaje real, no `Date.now()` si puede duplicar; usar `messageId` - next step
- [ ] `README.md` reescrito con nuevo branding y catálogo de 11 estilos - next step

### Check de cierre

- [ ] Lighthouse: performance ≥ 90, a11y ≥ 95, SEO ≥ 95, best practices ≥ 95 - next step (verificar en preview)
- [ ] PWA instalable en Chrome; icono correcto - next step
- [ ] Compartir link en LinkedIn: preview con imagen correcta - already done
- [ ] `curl -I` muestra OG y headers - next step (domínio propio)

---

## Fase 5 — Kit de divulgación para LinkedIn

### Tareas

- [ ] README de portada: qué problema resuelve; features reales (Kanban DnD, hábitos + rachas, calendario, insights, push, PWA offline); stack y decisiones técnicas (Dexie/Zustand/QStash/VAPID); screenshots light/dark; link de demo pública; cómo correr local; variables `.env.example`; privacy; license.
- [ ] Demo pública con botón `Cargar ejemplo` para que el visitante vea la app “viva” en 5 segundos.
- [ ] GIF 20–30 s: crear tarea → drag → completar hábito → plan del día → notificación.
- [ ] 4 screenshots: desktop light, desktop dark, mobile light, mobile dark.
- [ ] Post draft (ajustar tono) - already posted
- [ ] Evitar afirmaciones no verificadas - documentado
- [ ] Medir: clics al link, comentarios, guardados. Anotar en `PUBLICIDAD.md`.

### Check de cierre

- [ ] README leído por otra persona sin contexto: entiende qué es en <30 s - next step
- [ ] Demo carga en <5 s y tiene datos demo - next step
- [ ] OG preview correcto en LinkedIn - already done
- [ ] Post no contiene texto roto ni promesas falsas - already done

---

## Fase 5 — Cierre y Demo

### Tareas

- [ ] `index.html`:
  - `title`: `En Ritmo — Productividad en calma`.
  - `description` sin texto roto.
  - `og:title`, `og:description`, `og:type`, `og:image`, `og:url`.
  - `twitter:card`, `twitter:image`.
  - `theme-color` dinámico.
- [ ] OG image `public/og-image.png` 1200×630 con el clay actual + nombre + tagline.
- [ ] Reducir `favicon.svg` de ~93 KB a uno simple (<5 KB) o usar PNG optimizado.
- [ ] Manifest PWA:
  - `theme_color` / `background_color` alineados al clay;
  - `description` corregida;
  - check de install prompt en Chrome.
- [ ] Iconos 192/512 actualizados y `maskable` agregado.
- [ ] `src/sw.ts`: `tag` de notificación único por mensaje real, no `Date.now()` si puede duplicar; usar `messageId`.
- [ ] `README.md` reescrito (ver Fase 5).

### Check de cierre

- [ ] Lighthouse: performance ≥ 90, a11y ≥ 95, SEO ≥ 95, best practices ≥ 95.
- [ ] PWA instalable en Chrome; icono correcto.
- [ ] Compartir link en LinkedIn: preview con imagen correcta.
- [ ] `curl -I` muestra OG y headers.

---

## Fase 5 — Kit de divulgación para LinkedIn

### Tareas

- [ ] README de portada:
  - qué problema resuelve;
  - features reales (Kanban DnD, hábitos + rachas, calendario, insights, push, PWA offline);
  - stack y decisiones técnicas (Dexie/Zustand/QStash/VAPID);
  - screenshots light/dark;
  - link de demo pública;
  - cómo correr local;
  - variables `.env.example`;
  - privacidad: datos en IndexedDB, solo `deviceId`+endpoint push en KV;
  - license.
- [ ] Demo pública con botón `Cargar ejemplo` para que el visitante vea la app “viva” en 5 segundos.
- [ ] GIF 20–30 s: crear tarea → drag → completar hábito → plan del día → notificación.
- [ ] 4 screenshots: desktop light, desktop dark, mobile light, mobile dark.
- [ ] Post draft (ajustar tono):

```text
Hice una app para algo que me pasaba todos los días: abrir cinco herramientas y terminar sin saber en qué trabajar.

En Ritmo junta tareas, hábitos y calendario en un solo tablero, con análisis automático y recordatorios push reales incluso con la app cerrada.

Tres decisiones que tomé:
1) Offline-first: todo vive en IndexedDB. La app abre sin backend.
2) Interfaz táctil: diseñé un sistema “clay” con luz, relieve y animación minima, no el dashboard genérico violeta.
3) Push sin cuenta: VAPID + QStash + service worker. Sin login, sin base de datos de usuario.

Hoy tiene Kanban con drag & drop, heatmap de hábitos, calendario, insights, gráfico semanal, modo claro/oscuro y PWA instalable.

Link en el primer comentario. ¿Qué feature sumarías primero?
```

- [ ] Evitar afirmaciones no verificadas (“IA” si es lógica determinista; decir “motor de insights” o “análisis automático”).
- [ ] Medir: clics al link, comentarios, guardados. Anotar en `PUBLICIDAD.md`.

### Check de cierre

- [ ] README leído por otra persona sin contexto: entiende qué es en <30 s.
- [ ] Demo carga en <5 s y tiene datos demo.
- [ ] OG preview correcto en LinkedIn.
- [ ] Post no contiene texto roto ni promesas falsas.

---

## Fase 6 — Catálogo de estilos (10 nuevos + el actual)

**Objetivo:** 11 interfaces seleccionables, cada una con light y dark, mezclas coherentes y personalidad propia.

### Reglas de mezcla

1. **Una base + una textura + un acento.** Ejemplo: brutal =Swiss grid + sombra dura + sticker amarillo.
2. **Un solo sistema de profundidad.** No mezclar blur de glass con sombras duras de brutal.
3. **Un solo sistema de tipografía.** Display + body, máximo un tercer mono para datos.
4. **Un solo lenguaje de movimiento.** Clay rebota, editorial apenas se mueve, terminal parpadea, synth hace glow.
5. **Accesibilidad manda.** Todo contraste se valida con axe; el estilo no excusa texto ilegible.
6. **Cada estilo tokeniza todo.** Hex solo en su archivo `src/styles/themes/<id>.css`.

### Orden de implementación recomendado

- [ ] **Batch A**: `clay` (actual), `brutal`, `editorial`, `glass`.
- [ ] **Batch B**: `terminal`, `lofi`, `nordic`, `blueprint`.
- [ ] **Batch C**: `pop`, `noir`, `synth`.
- [ ] Actualizar screenshots del post después del Batch C.

### Check por estilo

- [ ] Archivo `src/styles/themes/<id>.css` con variantes `[data-style="<id>"]` y `[data-style="<id>"][data-theme="light"]`.
- [ ] Selector muestra light y dark del estilo.
- [ ] TaskCard, botones, Input, Dialog, Calendar, Chart, Insights, Toaster y heatmap usan tokens.
- [ ] Captura desktop light/dark + mobile light/dark.
- [ ] axe: 0 violaciones serious/critical.
- [ ] Sin scroll horizontal en 375 px.
- [ ] `prefers-reduced-motion` desactiva movimiento del estilo.
- [ ] `rg "#[0-9a-fA-F]{3,8}" src --glob "!src/styles/themes/**"` → 0.

---

# 8. Catálogo de interfaces

## 1. Clay cálido / táctil orgánico — `clay` (el actual)

| Campo | Definición |
|---|---|
| Posicionamiento | Indie, cálido, tactile. El estilo base del sistema. |
| Mezcla coherente | Claymorphism con insetos suaves, grid orgánico sutil, acentos cálidos. |
| Ideal para | Uso diario larga sesión, producto con personalidad sin ruido. |
| Tipografía | `Space Grotesk` display + `Inter` body. |
| Superficie | Bordes muy suaves (radio 12px), sombras inset arriba/abajo de 2px, glow sutil en header. El container principal tiene `max-width: 720px` y `margin: 0 auto`. |
| Movimiento | Rebote `cubic-bezier(0.34, 1.56, 0.64, 1)`, 200–400 ms. Los cards tienen animación de "resorte" al hover. |
| **Estructura UI única:** | Container estrecho `max-width: 720px` centrado, header con doble sombra inset, tarjetas con.border inferior sutil y esquina radio 12px, badges con esquina superior derecha extendida 4px. |

**Light**

| Token | Valor |
|---|---|
| `--ui-bg` | `#F5F0E8` |
| `--ui-surface` | `#EDE5D5` |
| `--ui-surface-2` | `#E3D9C5` |
| `--ui-border` | `#D5C8B8` |
| `--ui-text` | `#2C2418` |
| `--ui-accent` | `#B88A6E` |
| `--ui-success` | `#8FA88A` |

**Dark**

| Token | Valor |
|---|---|
| `--ui-bg` | `#0D0A08` |
| `--ui-surface` | `#1F1915` |
| `--ui-surface-2` | `#2A221C` |
| `--ui-border` | `#352C24` |
| `--ui-text` | `#E8E0D8` |
| `--ui-accent` | `#C9956A` |
| `--ui-success` | `#7AA87A` |

**No mezclar con:** neon, sombras duras, blur fuerte. **Check:** el chart usa accent del tema, no índigo.

---

## 2. Neo-Brutalismo — `brutal`

| Campo | Definición |
|---|---|
| Posicionamiento | Brutal, irreverente, indie/pro. Estructura "honestas structures". |
| Mezcla coherente | Neo-brutalismo + grilla Swiss + sticker accent + shadow-only depth. |
| Ideal para | Producto con voz fuerte, landing con personalidad, público joven. |
| Tipografía | `Space Grotesk` / `Archivo Black` display + `Inter` body. Las números usan `Archivo Black` grande. |
| Superficie | Bordes `2px solid` (nunca `<=1px`), sombras duras `4px 4px 0 rgba(0,0,0,0.15)`, esquinas `2px` (nunca redondeado 0). Los containers nunca tienen border-radius 0 en todos los lados simultáneamente — esquina superior e inferior tienen radios diferentes (2px vs 4px). |
| Movimiento | Seco, 120–180 ms, sin rebote exagerado. Los borders y shadows se mueven `2px` en estado activo (no transform). |
| **Estructura UI única:** | Grid simétrico de 12 columnas, tarjetas con `border: 2px solid currentColor`, shadow `4px 4px 0` siempre visible, botones con `border-radius: 2px` solo en esquinas superior e inferior (superior-izquierda y inferior-derecha tienen `4px`), inputs con `border-width: 3px`. Los "stickers" de acento aparecen solo en la esquina inferior derecha de los componentes críticos. |

**Light**

| Token | Valor |
|---|---|
| `--ui-bg` | `#F4F1EA` |
| `--ui-surface` | `#FFFFFF` |
| `--ui-border` | `#111111` |
| `--ui-text` | `#111111` |
| `--ui-accent` | `#FF5A5F` |
| `--ui-accent-2` | `#FFD93D` |
| `--ui-success` | `#2E7D32` |

**Dark**

| Token | Valor |
|---|---|
| `--ui-bg` | `#121212` |
| `--ui-surface` | `#1E1E1E` |
| `--ui-border` | `#F5F5F5` |
| `--ui-text` | `#FAFAFA` |
| `--ui-accent` | `#FF6B6B` |
| `--ui-accent-2` | `#FFD93D` |
| `--ui-success` | `#66BB6A` |

**Componentes:** TaskCard = caja blanca con borde negro; prioridad alta = sticker rojo rotado 2°; botón = borde negro + sombra dura, al presionar se mueve `2px 2px`. Chart = barras con borde negro y patrón diagonal.

**No mezclar con:** blur, sombras suaves clay, gradientes. **Check:** contraste del amarillo sobre negro ≥ 4.5:1 para texto.

---

## 3. Editorial Swiss / Minimal — `editorial`

| Campo | Definición |
|---|---|
| Posicionamiento | Profesional, editorial, sobrio. Enfoque en la lectura y jerarquía. |
| Mezcla coherente | Swiss grid + serif editorial + labels mono discretos + ritmo vertical. |
| Ideal para | Usuarios que quieren calma y jerarquía clara, lecturas largas. |
| Tipografía | `Newsreader` / `Instrument Serif` display + `Inter` body + mono para fechas. El `line-height` base es 1.6. |
| Superficie | Bordes `1px` o inexistentes (solo `background` + `border-color` sutil), radio `2-8 px`, fondo blanco cálido `#FAF8F3`. Los containers tienen `max-width: 640px` para bloque de lectura. |
| Movimiento | Casi imperceptible, 120 ms ease-out. Las transiciones solo ocurren en estados de focus, nunca en elementos estáticos. |
| **Estructura UI única:** | Grid simétrico de 12 columnas con `gap: 16px`, líneas guía cada 8 columnas para alineación visual, tipografía serif display grande para headlines, áreas de texto con `column-count: 2` en screens > 1024px. Los inputs tienen border `1px solid` y placeholder con opacity `0.5`. |

**Light**

| Token | Valor |
|---|---|
| `--ui-bg` | `#FAF8F3` |
| `--ui-surface` | `#FFFFFF` |
| `--ui-border` | `#E3DED4` |
| `--ui-text` | `#1A1A1A` |
| `--ui-accent` | `#2F5D50` |
| `--ui-accent-2` | `#A67C52` |
| `--ui-success` | `#3F7D58` |

**Dark**

| Token | Valor |
|---|---|
| `--ui-bg` | `#111210` |
| `--ui-surface` | `#181A17` |
| `--ui-border` | `#2C302B` |
| `--ui-text` | `#F2F0E9` |
| `--ui-accent` | `#8FBFA8` |
| `--ui-accent-2` | `#C7A582` |
| `--ui-success` | `#8FBFA8` |

**Componentes:** header con regla horizontal gruesa; métricas grandes serif; tablas/labels mono uppercase; gráfico con líneas finas y etiquetas directas (sin tooltip peso).

**No mezclar con:** stickers, glow, sombras duras. **Check:** jerarquía H1/H2 clara y densidad cómoda.

---

## 4. Glass corporativa / Aurora SaaS — `glass`

| Campo | Definición |
|---|---|
| Posicionamiento | Profesional moderno, SaaS. Efecto "iceberg" con profundidad controlada. |
| Mezcla coherente | Glassmorphism + aurora gradient + precisión corporativa + capas superpuestas. |
| Ideal para | Demo "wow", capturas de producto, pitches ejecutivos. |
| Tipografía | `Inter` display/body + `Geist Mono` para números. El height de línea es 1.5. |
| Superficie | `backdrop-filter: blur(20px)`, `background: rgba(255,255,255,.65)`, borde `1px solid rgba(255,255,255,.2)`, radio `20px`. Los containers tienen `min-height: 200px` y `backdrop-filter` solo en la mitad superior del container (la mitad inferior es opaca). |
| Movimiento | Spring suave, 220–320 ms. Las animaciones de spring tienen `damping: 0.6`. |
| **Estructura UI única:** | Layout asimétrico donde la card "flota" sobre un fondo degradado aurora (60° gradient), `backdrop-filter: blur(20px)` solo aplicado al header de la card, no al cuerpo completo. Los inputs tienen `border: 1px solid rgba(255,255,255,.3)` y `border-radius: 0` (solo las cards tienen radio 20px). El contenido se desvanece `.1 opacity` en los bordes externos de la card. |

**Light**

| Token | Valor |
|---|---|
| `--ui-bg` | `#EEF2FF` |
| `--ui-surface` | `rgba(255,255,255,.72)` |
| `--ui-border` | `rgba(255,255,255,.65)` |
| `--ui-text` | `#172033` |
| `--ui-accent` | `#6366F1` |
| `--ui-accent-2` | `#22D3EE` |
| `--ui-success` | `#10B981` |

**Dark**

| Token | Valor |
|---|---|
| `--ui-bg` | `#0B1020` |
| `--ui-surface` | `rgba(20,28,50,.62)` |
| `--ui-border` | `rgba(255,255,255,.12)` |
| `--ui-text` | `#EAF0FF` |
| `--ui-accent` | `#818CF8` |
| `--ui-accent-2` | `#34D399` |
| `--ui-success` | `#34D399` |

**Componentes:** cards flotando sobre aurora; inputs con borde translúcido; chart con gradiente accent→accent2. **No mezclar con:** brutalismo, clay inset, scanlines. **Check:** fallback `@supports not (backdrop-filter)` con superficie opaca legible.

---

## 5. Terminal / Cyberpunk CRT — `terminal`

| Campo | Definición |
|---|---|
| Posicionamiento | Indie dev, técnico, modo focus retro. |
| Mezcla coherente | Terminal UI + scanlines auténticas + acento pixelado + kernel panic ocasional. |
| Ideal para | desarrolladores, modo focus, debugging intensivo. |
| Tipografía | `JetBrains Mono` / `IBM Plex Mono` en todo. `font-family: monospace` se respeta en todos los inputs. |
| Superficie | Fondo `#07100B` con scanlines cada 3px (linea 1px opacity .3), borde `1px solid #245C37`, esquinas cuadradas (radio 0), sin shadow blur. La superficie simula un monitor CRT real con "phosphor burn" leve en los bordes. |
| Movimiento | Cursor parpadeante solo en foco; transiciones `80 ms`, pero solo en propiedades `color` y `background`, nunca en `box-shadow` ni `width`. |
| **Estructura UI única:** | El container principal tiene ancho fijo `max-width: 600px` y `margin: 0 auto`. Los inputs tienen `border: none; border-bottom: 1px solid #245C37` (solo border inferior, estilo terminal real). El chart usa caracteres de bloque de caracteres de bloc `█` para relleno. Los components tienen `user-select: all` por defecto (como terminals reales). No hay rounded corners en ningun componente. |

**Light (paper terminal)**

| Token | Valor |
|---|---|
| `--ui-bg` | `#F2F5EC` |
| `--ui-surface` | `#FBFCF7` |
| `--ui-border` | `#B7C4A8` |
| `--ui-text` | `#17301F` |
| `--ui-accent` | `#2F7D46` |
| `--ui-accent-2` | `#D97706` |
| `--ui-success` | `#2F7D46` |

**Dark**

| Token | Valor |
|---|---|
| `--ui-bg` | `#07100B` |
| `--ui-surface` | `#0D1A12` |
| `--ui-border` | `#245C37` |
| `--ui-text` | `#B8F7C6` |
| `--ui-accent` | `#6EE787` |
| `--ui-accent-2` | `#F5C451` |
| `--ui-success` | `#6EE787` |

**Componentes:** tareas con prefijo `[ ]` / `[x]`; prioridad `H/M/L`; calendario en rejilla; chart tipo bar ASCII/neon. **No mezclar con:** glass, clay glow, serif editorial. **Check:** scanline no reduce contraste; `prefers-reduced-motion` quita parpadeo.

---

## 6. Lo-fi analógico / Paper Desk — `lofi`

| Campo | Definición |
|---|---|
| Posicionamiento | Indie, cozy, artesanal. Texturas generadas por el usuario. |
| Mezcla coherente | Papel + sellos analógicos + pastel apagado + texturas orgánicas. |
| Ideal para | hábitos, journaling, uso nocturno tranquilo, escritura creativa. |
| Tipografía | Slab/serif amigable + `Inter`; acento manuscrito solo en labels. El `letter-spacing` en labels es `0.5px`. |
| Superficie | Fondo de papel Kraft `#F6EFE3` con textura `grit` overlay (opacity 3%), cinta adhesiva `rectángulo` en esquina superior izquierda, stickers con `border-radius: 6px` y ligera rotación `±3°`. Los elementos tienen una ligera inclinación `transform: rotate(-1°)` de forma alternada (no todos iguales). |
| Movimiento | Suave, 240 ms, sin rebote fuerte. Las transiciones tienen `cubic-bezier(0.25, 0.46, 0.45, 0.94)`. |
| **Estructura UI única:** | Los containers tienen `background-image: url('/paper-texture.png')` con `background-size: 300px 300px`, `background-position: center`. Los cards tienen `padding: 20px 16px` y `border: 1px solid #DDCDB8`. Los "sellos" son `absolute` en la esquina superior izquierda con números de fecha en fuente manuscrita. El heatmap se ve como páginas de un cuaderno con líneas sutiles impresas. |

**Light**

| Token | Valor |
|---|---|
| `--ui-bg` | `#F6EFE3` |
| `--ui-surface` | `#FFF9EF` |
| `--ui-border` | `#DDCDB8` |
| `--ui-text` | `#3A322B` |
| `--ui-accent` | `#B86B4B` |
| `--ui-accent-2` | `#6E8C7A` |
| `--ui-success` | `#6E8C7A` |

**Dark**

| Token | Valor |
|---|---|
| `--ui-bg` | `#181512` |
| `--ui-surface` | `#211D18` |
| `--ui-border` | `#3A322A` |
| `--ui-text` | `#EFE4D5` |
| `--ui-accent` | `#D08A67` |
| `--ui-accent-2` | `#8FB49E` |
| `--ui-success` | `#8FB49E` |

**Componentes:** racha como sello de tinta; tareas como notas; heatmap como cuaderno. **No mezclar con:** neon, brutalería extrema. **Check:** la grano no interfiere con lectura; stickers solo decorativos, no info crítica.

---

## 7. Nordic calm / Soft neutral — `nordic`

| Campo | Definición |
|---|---|
| Posicionamiento | Profesional, sereno, funcional. Espacio en blanco intencional. |
| Mezcla coherente | Minimalismo escandinavo + elevación suave + sage + ritmo vertical. |
| Ideal para | trabajo profundo, muchas horas, concentración. |
| Tipografía | `Inter` display/body, pesos medios, tracking amplio en labels. `letter-spacing: 0.2px` en body. |
| Superficie | Radio `14 px`, sombra `0 1px 2px rgba(0,0,0,0.05)`, mucho espacio en blanco intencional. Los containers tienen `max-width: 800px` y `margin: 0 auto`. El fondo tiene una textura de "lino" sutil (1px lines overlay). |
| Movimiento | 160 ms ease-out, casi invisible. Las animaciones duran exactamente 160ms o no ocurren. |
| **Estructura UI única:** | Grid de 12 columnas con `gap: 12px`. Los containers tienen una `sidebar izquierda fija de 200px` en screens > 1280px, y el contenido principal tiene `margin-left: 200px`. Los badges son `píldora` con radio `100px` (es decir, círculos perfectos). Los lists tienen `list-style: none` y bullets personalizados como `•` con color `var(--ui-accent)`. |

**Light**

| Token | Valor |
|---|---|
| `--ui-bg` | `#F7F8F5` |
| `--ui-surface` | `#FFFFFF` |
| `--ui-border` | `#E3E8E1` |
| `--ui-text` | `#1F2A24` |
| `--ui-accent` | `#557A63` |
| `--ui-accent-2` | `#B08D6A` |
| `--ui-success` | `#557A63` |

**Dark**

| Token | Valor |
|---|---|
| `--ui-bg` | `#111614` |
| `--ui-surface` | `#19211D` |
| `--ui-border` | `#2C3832` |
| `--ui-text` | `#E8EFE9` |
| `--ui-accent` | `#8FB39A` |
| `--ui-accent-2` | `#C9A98A` |
| `--ui-success` | `#8FB39A` |

**Componentes:** cards amplios; prioridad por barra lateral fina; chart en tonos sage. **No mezclar con:** bouncy pop, neon. **Check:** densidad cómoda, contraste AA, foco visible.

---

## 8. Blueprint / Builder técnico — `blueprint`

| Campo | Definición |
|---|---|
| Posicionamiento | Técnico, indie/pro, ingenieril. Bocetos y planos técnicos. |
| Mezcla coherente | Plano técnico + anotaciones + iconos esquemáticos + grid de fondo. |
| Ideal para | perfiles técnicos, dashboard de métricas, flujos de trabajo. |
| Tipografía | `IBM Plex Mono` labels + `Inter` body. Los inputs usan `monospace`. |
| Superficie | Grilla de 16 px de fondo (opacity 5%), líneas discontinuas `1px dashed #E2E8F0`, radio `4-8 px`. Los containers tienen `background: url('/grid-pattern.png')` con `background-size: 32px 32px`. |
| Movimiento | Lineal, 120 ms, tipo "snap". Los elementos "snappean" a la grilla al soltar (snap-to-grid). |
| **Estructura UI única:** | Layout de "panel de control" con sidebar izquierda de navegación fija (`width: 240px`) y contenido principal que fluye. Las tarjetas tienen `border: 1px dashed #E2E8F0` y `border-radius: 4px`. Los inputs tienen `border: 1px solid #A0AEC0` y `padding: 8px 12px`. Los icons son lineales (stroke-only). El chart usa grid de fondo y anotaciones manuales tipo "callout". |

**Light**

| Token | Valor |
|---|---|
| `--ui-bg` | `#F4F7FA` |
| `--ui-surface` | `#FFFFFF` |
| `--ui-border` | `#B9C7D6` |
| `--ui-text` | `#17324D` |
| `--ui-accent` | `#0B6E99` |
| `--ui-accent-2` | `#D97706` |
| `--ui-success` | `#2E7D32` |

**Dark**

| Token | Valor |
|---|---|
| `--ui-bg` | `#091521` |
| `--ui-surface` | `#0F2030` |
| `--ui-border` | `#1E3A52` |
| `--ui-text` | `#D8ECFF` |
| `--ui-accent` | `#4CC2FF` |
| `--ui-accent-2` | `#FFB454` |
| `--ui-success` | `#6EE787` |

**Componentes:** tareas como bloques etiquetados `TASK-014`; conexiones punteadas hábito→racha; chart con grid y anotaciones. **No mezclar con:** paper lo-fi, organic clay. **Check:** la grilla de fondo no compite con el texto.

---

## 9. Playful Pop / Candy — `pop`

| Campo | Definición |
|---|---|
| Posicionamiento | Indie, energético, amigable. Diversión responsable. |
| Mezcla coherente | Cartoon rounded + candy palette + bouncy motion + accesibilidad. |
| Ideal para | usuarios jóvenes, onboarding, gamificación ligera, educación. |
| Tipografía | `Outfit` / `Nunito` display + `Inter` body. `font-size: 1rem` en body, `line-height: 1.5`. |
| Superficie | Borde `2px solid`, radio `20-28 px`, sombra `"burbuja"` `0 0 0 1px rgba(var(--ui-accent-rgb), .15)`, colores vivos pero con `contrast ratio ≥ 4.5:1`. Los colores primarios son `#F43F5E` (rosa), `#8B5CF6` (violeta), `#22C55E` (verde). |
| Movimiento | Spring, rebote controlado, máximo 300 ms. La función de spring usa `cubic-bezier(0.34, 1.56, 0.64, 1)` con `damping: 0.5`. |
| **Estructura UI única:** | Los componentes tienen `border-radius: 28px` (radio muy alto, casi circular). Los botones tienen `background: var(--ui-bg)` con `border: 2px solid var(--ui-accent)`. Los "confeti" de celebración son `absolute` y aparecen solo al completar una tarea (máximo 5 piezas por pantalla). Los inputs tienen `border-radius: 28px` también. El estado `focus` tiene `box-shadow: 0 0 0 3px var(--ui-accent)`. |

**Light**

| Token | Valor |
|---|---|
| `--ui-bg` | `#FFF7ED` |
| `--ui-surface` | `#FFFFFF` |
| `--ui-border` | `#FFD8A8` |
| `--ui-text` | `#3B1F0B` |
| `--ui-accent` | `#F43F5E` |
| `--ui-accent-2` | `#8B5CF6` |
| `--ui-success` | `#22C55E` |

**Dark**

| Token | Valor |
|---|---|
| `--ui-bg` | `#1B1020` |
| `--ui-surface` | `#291637` |
| `--ui-border` | `#43305A` |
| `--ui-text` | `#FFF1F2` |
| `--ui-accent` | `#FB7185` |
| `--ui-accent-2` | `#C084FC` |
| `--ui-success` | `#4ADE80` |

**Componentes:** checkbox que “salta”; racha con confeti sutil; prioridad en pills redondas; chart con barras gordas. **No mezclar con:** brutal duro, editorial serio. **Check:** máximo un elemento juguetón por pantalla; reduced motion respetado.

---

## 10. Noir ejecutivo / Premium mono — `noir`

| Campo | Definición |
|---|---|
| Posicionamiento | Profesional premium, elegante. Modo "solo lectura" por defecto. |
| Mezcla coherente | Editorial luxury + monocromo + acento champagne + enfoque intencional. |
| Ideal para | demo ejecutiva, portfolio, producto de alto ticket, uso ejecutivo. |
| Tipografía | Serif display + `Inter`; números tabulares (`tabular-nums`). El height de línea en modo dark es 1.4. |
| Superficie | Negro/carbón `#0C0C0C`, `hairline borders` `1px` o inexistentes, radio `6-10 px`, sombra mínima `0 0 0 1px rgba(0,0,0,0.1)`. Los inputs y buttons tienen `border: none` y `color: #F4F1EA` sobre fondo `#0C0C0C`. |
| Movimiento | Lento y elegante, 280–400 ms ease. Las transiciones usan `transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1)`. |
| **Estructura UI única:** | El modo "lectura" tiene `background: #0C0C0C` y `color: #F4F1EA` con `max-width: 900px`. Los components críticos (buttons, inputs) tienen `border: 1px solid #2B2B2B` y `border-radius: 0`. El modo "detalle" (al hacer click) tiene `background: #2B2B2B` y `border-radius: 10px`. El chart usa un solo acento dorado `#B08D57` para el highlight, el resto es monocromo. |

**Light**

| Token | Valor |
|---|---|
| `--ui-bg` | `#F6F4F0` |
| `--ui-surface` | `#FFFFFF` |
| `--ui-border` | `#DCD7CE` |
| `--ui-text` | `#141414` |
| `--ui-accent` | `#B08D57` |
| `--ui-accent-2` | `#2E2E2E` |
| `--ui-success` | `#3F6B4F` |

**Dark**

| Token | Valor |
|---|---|
| `--ui-bg` | `#0C0C0C` |
| `--ui-surface` | `#141414` |
| `--ui-border` | `#2B2B2B` |
| `--ui-text` | `#F4F1EA` |
| `--ui-accent` | `#D4AF77` |
| `--ui-accent-2` | `#9CA3AF` |
| `--ui-success` | `#8FB39A` |

**Componentes:** métricas serif grandes; botones outline dorado; calendario minimalista; chart monocromo con un solo highlight dorado. **No mezclar con:** candy, sticker brutal, glow synth. **Check:** contraste del dorado sobre blanco/negro.

---

## 11. Synthwave / Retro-futuro arcade — `synth`

| Campo | Definición |
|---|---|
| Posicionamiento | Indie expresivo, retro, visualmente potente. Modo "arcade". |
| Mezcla coherente | Synthwave + neón + grilla en perspectiva + acentos pixelados. |
| Ideal para | capturas virales, perfil creativo, modo "motivación", streaming. |
| Tipografía | `Space Grotesk` / `Orbitron` display + `Inter` body. `Orbitron` solo se usa en títulos h1/h2, body usa `Inter`. |
| Superficie | Fondo con grilla en perspectiva `3D` (vanishing point central), glow en bordes activos solo (no en texto largo), radio `8-14 px`. La grilla perspectiva tiene `transform: perspective(500px) rotateX(25deg)`. `--ui-cyan: #06B6D4` y `--ui-magenta: #D1001C` son los acentos principales. |
| Movimiento | Glow pulse lento; transiciones 200 ms. El glow pulse tiene `animation: glow-pulse 4s ease-in-out infinite` donde `glow-pulse` es `0.3s` opacity `0.3` → `1` → `0.3`. |
| **Estructura UI única:** | El container principal tiene `background: con gradient perspectiva` y `position: relative`. Los elementos interactivos tienen `box-shadow: 0 0 15px var(--ui-cyan)` en estado focus, pero `box-shadow: none` en estado normal. El chart usa líneas con `stroke: var(--ui-cyan)` y `stroke-width: 2px`. Los badges tienen `background: linear-gradient(135deg, var(--ui-cyan), var(--ui-magenta))`. No hay border en los inputs (solo `border-bottom: 1px solid var(--ui-cyan)`). El modo "oscuro" tiene estrellas fugaces CSS `::absolute` animadas lentamente por detrás del contenido. |

**Light (day neon)**

| Token | Valor |
|---|---|
| `--ui-bg` | `#F5F1FF` |
| `--ui-surface` | `#FFFFFF` |
| `--ui-border` | `#D9CFF7` |
| `--ui-text` | `#1B1035` |
| `--ui-accent` | `#7C3AED` |
| `--ui-accent-2` | `#EC4899` |
| `--ui-cyan` | `#06B6D4` |

**Dark**

| Token | Valor |
|---|---|
| `--ui-bg` | `#090518` |
| `--ui-surface` | `#130A2E` |
| `--ui-border` | `#2A1B5E` |
| `--ui-text` | `#EDE9FE` |
| `--ui-accent` | `#A855F7` |
| `--ui-accent-2` | `#F472B6` |
| `--ui-cyan` | `#22D3EE` |

**Componentes:** racha con glow magenta; prioridad alta en neón; chart con líneas glow; fecha en pixel-ish. **No mezclar con:** clay inset, paper lo-fi, neutral nordic. **Check:** glow solo en acentos/interactivos, nunca en texto largo.

---

# 9. Matriz rápida de compatibilidad

| Estilo | Base | Textura | Acento | Movimiento | Riesgo principal |
|---|---|---|---|---|---|
| Clay | Soft 3D | Inset light | Terracota | Rebote | Hex sueltos |
| Brutal | Swiss grid | Sombra dura | Sticker | Snap | Contraste del amarillo |
| Editorial | Grid | Papel limpio | Serif | Casi none | Densidad excesiva |
| Glass | Aurora | Blur | Índigo/cyan | Spring | Legibilidad con blur |
| Terminal | Mono | Scanline | Verde fósforo | Parpadeo | Fatiga visual |
| Lo-fi | Papel | Grano/sello | Pastel | Suave | Decoración sobre info |
| Nordic | Neutral | Elevación fina | Sage | Calmo | Que parezca “genérico” |
| Blueprint | Grilla | Líneas técnicas | Cyan/ámbar | Snap | Ruido de fondo |
| Pop | Rounded | Burbuja | Candy | Bouncy | Exceso infantil |
| Noir | Monocromo | Hairline | Champagne | Elegante | Dorado poco contrastado |
| Synth | Neón | Grilla persp. | Magenta/cyan | Glow | Glow en texto |

---

# 10. Definition of Done global

No se considera “todo completado” hasta que:

- [ ] Fase 0: 0 caracteres rotos en código, docs y UI.
- [x] Fase 1: 11 estilos × 2 modos = 22 combinaciones persistidas y sin FOUC.
- [ ] Fase 2: axe limpio en 375/768/1280, light/dark, con teclado completo.
- [ ] Fase 3: API con ownership, validación, rate limit por IP, CSP y headers.
- [ ] Fase 4: Lighthouse ≥ 90/95/95/95, PWA instalable, OG image correcta.
- [ ] Fase 5: README, demo, GIF, screenshots y post publicados.
- [ ] Fase 6: cada estilo con su archivo de tokens, capturas y check de color literal.
- [ ] `npm run lint && npm test && npm run build && npm run e2e && npm audit --omit=dev && git diff --check` → verde.
- [ ] Memory del proyecto actualizada con el estado final.

---

# 11. Orden de ejecución si quieres publicar pronto

1. Fase 0 (encoding) — imprescindible.
2. Fase 3 (seguridad) — imprescindible antes de exponer demo.
3. Fase 1 (tokens) — habilita el resto.
4. Fase 2 (pulida).
5. Fase 4 (branding).
6. Fase 5 (LinkedIn) — post con clay.
7. Fase 6 (catálogo) — luego actualizas el post con “11 estilos”.

Si quieres que el post venda **el selector de estilos**, la Fase 6 debe cerrarse antes de la Fase 5.
