# En Ritmo

Dashboard offline-first para gestionar tareas, hábitos y calendario en una sola pantalla. Once interfaces completas —cada una con modo claro y oscuro— construidas sobre la misma estructura funcional.

## Demo

- Video: `demo/en-ritmo-demo.webm` (31 s). Recorre tareas, hábitos, calendario, reporte semanal y cuatro estilos en vivo: brutal, editorial, synthwave y terminal.
- Exploración local: botón **Cargar ejemplo** en el header. Carga tareas, hábitos y eventos mock sin borrar la configuración de apariencia.

## Funcionalidades

### Tareas

- Kanban con tres columnas de prioridad: alta, media y baja.
- Drag & drop y reorden con `@dnd-kit`; cambio de prioridad por teclado.
- Alta inline por columna, edición, eliminación, toggle de completado y ocultar completadas.
- Recurrencia por días de la semana y recordatorios con mensaje propio.
- Persistencia en IndexedDB mediante Dexie.

### Hábitos

- Alta, edición, eliminación y toggle diario.
- Racha actual y mejor racha histórica.
- Heatmap estilo GitHub: 52 semanas × 7 días, anclado en la fecha de hoy.

### Calendario e insights

- Calendario mensual con eventos por categoría y alta desde cada día.
- Eventos persistidos en `localStorage` bajo `ritmo-calendar-events`.
- Insights deterministas: franja horaria más productiva, mejor día, demora en prioridad alta y rachas. Sin inferencia externa.
- Gráfico semanal y reporte descargable con Recharts.

### Apariencia

Once estilos seleccionables desde un Radix Dialog con vista previa: `clay`, `brutal`, `editorial`, `glass`, `terminal`, `lofi`, `nordic`, `blueprint`, `pop`, `noir` y `synth`. Cada estilo redefine tipografías, bordes, sombras, iconos, tarjetas, modales, calendario y layout mediante tokens `--ui-*` y reglas por `data-style`.

Preferencias guardadas en `localStorage`: `ritmo:style` y `ritmo:theme`. El diálogo permanece abierto al aplicar un estilo para comparar sin perder el contexto.

### PWA y notificaciones

- Service Worker con Workbox: precache de 33 assets (~988 KB) e instalable como PWA.
- Push remoto implementado con VAPID + `web-push`, cola QStash y suscripciones en Vercel KV. Requiere variables de entorno en producción; si faltan claves, la app lo avisa.
- El backend solo almacena `deviceId` y el endpoint de suscripción. Las tareas, hábitos y eventos no salen del dispositivo.

Estado actual: los recordatorios locales usan `setTimeout` y requieren permiso con la pestaña abierta. El helper `showNotification` tiene un early return cuando recibe `body` (`src/utils/notifications/scheduler.ts:72`), por lo que esos avisos locales no se muestran hoy. No se afirma recepción verificada de push sin las claves de producción configuradas.

## Stack

| Categoría | Tecnología |
|---|---|
| UI | React 19, TypeScript 6 |
| Build | Vite 8, Tailwind CSS 4, `@tailwindcss/vite` |
| Estado | Zustand 5 |
| Persistencia local | Dexie 4 sobre IndexedDB, `localStorage` |
| Drag & drop | `@dnd-kit/core`, `@dnd-kit/sortable` |
| Gráficos | Recharts 3 |
| Diálogos | Radix UI |
| Fechas | date-fns 4 |
| PWA | `vite-plugin-pwa`, Workbox |
| Push | `web-push`, Upstash QStash, Vercel KV |

## Estructura

```text
src/
├── components/
│   ├── calendar/CalendarView.tsx
│   ├── charts/ProductivityChart.tsx
│   ├── habits/{HabitTracker,HabitHeatmap}.tsx
│   ├── notifications/NotificationSettings.tsx
│   ├── tasks/TaskBoard.tsx
│   └── ui/{AppearancePicker,InsightsPanel,TaskCard,PlanDelDia,Toaster}.tsx
├── db/{database,lazyDb,sampleData}.ts
├── hooks/{useAppearance,useDatabase,useNotifications}.ts
├── lib/{styleMeta,toast,utils}.ts
├── store/{taskStore,habitStore,calendarStore}.ts
├── styles/themes/{tokens,structure,previews,<id>}.css
├── types/index.ts
├── utils/{analytics,notifications,seedData}.ts
├── App.tsx
├── index.css
├── main.tsx
└── sw.ts
api/{_lib,subscribe,schedule,notify,cancel,daily}.ts
demo/en-ritmo-demo.webm
```

## Datos y persistencia

Dexie, base `productivity-db`, versión 3:

| Tabla | Índices |
|---|---|
| `tasks` | `id, priority, completedAt, reminderAt` |
| `habits` | `id, reminderTime` |
| `completionLog` | `++id, dateKey, taskId` |

`Task` incluye `recurringDays`, `reminderAt` y `reminderMessage`. `Habit` incluye `completionDates` y `reminderTime`. Los eventos de calendario viven en `localStorage`, separados de la base local.

## Layout

Contenedor principal `max-w-[1600px]`. En `xl`, el grid usa `minmax(0,2.4fr)` para tareas y `minmax(22rem,1fr)` para hábitos. En mobile, las columnas Kanban se apilan con scroll horizontal por breakpoint.

## Puesta en marcha

Requisitos: Node.js LTS y npm.

```bash
npm install
npm run dev
```

App en `http://localhost:5173`.

| Script | Uso |
|---|---|
| `npm run dev` | Desarrollo con HMR |
| `npm run build` | `tsc -b` + build de producción y Service Worker |
| `npm run preview` | Preview del build |
| `npm run lint` | ESLint |
| `npm run test` | Vitest |
| `npm run e2e` | Playwright |
| `npm run check:encoding` | Guardia UTF-8 sin BOM ni mojibake |

## Configuración

Variables en `.env` / entorno de Vercel:

```text
VITE_VAPID_PUBLIC_KEY
VITE_API_BASE
VAPID_PUBLIC_KEY
VAPID_PRIVATE_KEY
VAPID_SUBJECT
QSTASH_URL
QSTASH_TOKEN
QSTASH_CURRENT_SIGNING_KEY
QSTASH_NEXT_SIGNING_KEY
```

Sin `QSTASH_*` ni KV, el flujo de push remoto no puede programarse ni entregarse. No subir claves privadas al repositorio.
