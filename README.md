# En Ritmo · Dashboard de Productividad

Aplicación offline-first para gestión de tareas, hábitos y calendario, con 11 estilos visuales seleccionables y análisis automático de productividad.

---

## ✨ Características principales

### 📋 Gestión de Tareas (Kanban)
- Tablero Kanban con **3 columnas de prioridad**: Alta, Media y Baja
- **Arrastrar y soltar** (drag & drop) para mover tareas entre columnas usando `@dnd-kit`
- Crear tareas directamente desde cada columna con input inline
- Marcar tareas como completadas con checkbox personalizado
- Cambiar la prioridad de una tarea desde un dropdown compacto
- Eliminar tareas con botón que aparece al hacer hover
- Persistencia automática en base de datos local (IndexedDB)

### 🎯 Seguimiento de Hábitos
- Agregar hábitos personales ilimitados
- Marcar hábitos completados por día (toggle)
- **Calendario semanal** que muestra el historial de la semana actual
- Contador de **racha activa** (días consecutivos completados)
- Cálculo automático de racha actual y mejor racha histórica
- Persistencia local: los datos sobreviven recargas del navegador

### 📊 Gráfico de Productividad
- Gráfico de barras con las **tareas completadas en los últimos 7 días**
- Visualización interactiva con tooltips por día
- Construido con `recharts` + `ResponsiveContainer`

### 💡 Motor de Insights
Análisis automático de patrones de productividad basado en datos reales:

| Insight | Condición |
|---|---|
| 🌅 Productividad matutina | +60% de tareas completadas entre 6h y 12h |
| 🌙 Productividad nocturna | +60% de tareas completadas entre 18h y 24h |
| 📈 Mejor día de la semana | Detecta el día con más tareas completadas (mín. 3) |
| ⚠️ Demora en tareas importantes | Tareas de alta prioridad tardaron +2 días en completarse |
| 🔥 Excelente racha | Hábito con racha histórica mayor a 5 días |

---

## 🏗️ Arquitectura

```
src/
├── components/
│   ├── charts/
│   │   └── ProductivityChart.tsx   # Gráfico de barras últimos 7 días
│   ├── habits/
│   │   └── HabitTracker.tsx        # Lista de hábitos + calendario semanal
│   ├── tasks/
│   │   └── TaskBoard.tsx           # Board Kanban con DnD
│   └── ui/
│       ├── InsightsPanel.tsx       # Panel de insights automáticos
│       └── TaskCard.tsx            # Tarjeta individual de tarea
├── db/
│   ├── database.ts                 # Configuración Dexie + operaciones CRUD
│   └── sampleData.ts               # Datos de ejemplo
├── hooks/
│   └── useDatabase.ts              # Hook para inicialización y reset de DB
├── store/
│   ├── taskStore.ts                # Store Zustand para tareas
│   └── habitStore.ts               # Store Zustand para hábitos
├── types/
│   └── index.ts                    # Tipos TypeScript (Task, Habit, Priority)
├── utils/
│   ├── analytics/
│   │   └── insightsEngine.ts       # Motor de análisis de productividad
│   └── seedData.ts                 # Cargador de datos demo
├── App.tsx                         # Layout principal y composición
├── App.css                         # Estilos de botones y spinner
├── index.css                       # Tokens de diseño, glassmorphism, animaciones
└── main.tsx                        # Entry point React
```

---

## 🛠️ Stack tecnológico

| Categoría | Tecnología | Versión |
|---|---|---|
| Framework | React | 19 |
| Lenguaje | TypeScript | ~6.0 |
| Build tool | Vite | 8 |
| Estilos | Tailwind CSS | 4 |
| Plugin Tailwind | @tailwindcss/vite | 4 |
| Estado global | Zustand | 5 |
| Base de datos | Dexie (IndexedDB) | 4 |
| Drag & Drop | @dnd-kit/core + sortable | 6/10 |
| Gráficos | Recharts | 3 |
| Fechas | date-fns | 4 |

---

## 💾 Persistencia de datos

La aplicación usa **IndexedDB** a través de **Dexie.js** como base de datos del lado del cliente. Toda la información se almacena localmente en el navegador sin necesidad de un servidor backend.

### Esquema de base de datos

```ts
// Base de datos: 'productivity-db' (versión 1)

// Tabla: tasks
interface Task {
  id: string;          // UUID generado con crypto.randomUUID()
  title: string;
  priority: 'low' | 'medium' | 'high';
  completed: boolean;
  completedAt: Date | null;
  createdAt: Date;
}

// Tabla: habits
interface Habit {
  id: string;          // UUID generado con crypto.randomUUID()
  name: string;
  completionDates: Date[];  // Historial completo de días completados
}
```

### Índices
- `tasks`: indexado por `id`, `priority`, `completedAt`
- `habits`: indexado por `id`

---

## 🗂️ Estado global (Zustand)

### `useTaskStore`
```ts
fetchTasks()                           // Carga tareas desde IndexedDB
addTask(title, priority)               // Crea y persiste una nueva tarea
toggleTask(id)                         // Completa / descompleta una tarea
updatePriority(id, priority)           // Cambia la prioridad de una tarea
deleteTask(id)                         // Elimina una tarea
reorderTasks(tasks)                    // Reordena tareas tras DnD
```

### `useHabitStore`
```ts
fetchHabits()                          // Carga hábitos desde IndexedDB
addHabit(name)                         // Crea y persiste un nuevo hábito
toggleHabit(id)                        // Marca / desmarca el hábito hoy
getTodayStatus(id)  → boolean          // ¿Fue completado hoy?
getStreak(id)       → number           // Racha actual (días consecutivos)
getBestStreak(id)   → number           // Mejor racha histórica
```

> En modo desarrollo ambos stores emiten logs por consola en cada actualización de estado.

---

## 🎨 Sistema de diseño

### Paleta de colores

| Uso | Color |
|---|---|
| Acento principal | Violeta `#8b5cf6` |
| Acento hover | Violeta oscuro `#7c3aed` |
| Gradiente acento | `from-violet-500 to-pink-500` |
| Prioridad Alta | Rojo `red-500` |
| Prioridad Media | Ámbar `amber-400` |
| Prioridad Baja | Gris `slate-400` |
| Hábito completado | Esmeralda `emerald-500` |

### Glassmorphism

La clase `.glass` aplica el efecto en modo claro y oscuro:

```css
/* Claro */
background: rgba(255, 255, 255, 0.85);
backdrop-filter: blur(10px);
border: 1px solid rgba(255, 255, 255, 0.2);

/* Oscuro */
background: rgba(30, 41, 59, 0.85);
border: 1px solid rgba(255, 255, 255, 0.1);
```

### Animaciones disponibles

| Clase | Efecto |
|---|---|
| `animate-slide-in` | Aparece subiendo desde abajo (0.6s) |
| `animate-fade-in` | Aparece con fade + translateY (0.4s) |
| `animate-pulse-slow` | Pulso de opacidad suave (2s loop) |

### Tema claro / oscuro
Se activa automáticamente según la preferencia del sistema operativo (`prefers-color-scheme`). No requiere toggle manual.

---

## 🚀 Instalación y uso

### Requisitos
- Node.js 18+
- npm 9+

### Pasos

```bash
# Clonar el repositorio
git clone <url-del-repo>
cd dashboard-productividad

# Instalar dependencias
npm install

# Iniciar servidor de desarrollo
npm run dev
```

La aplicación estará disponible en `http://localhost:5173`.

### Scripts disponibles

| Comando | Descripción |
|---|---|
| `npm run dev` | Servidor de desarrollo con HMR |
| `npm run build` | Compilación para producción (`tsc + vite build`) |
| `npm run preview` | Preview del build de producción |
| `npm run lint` | Linting con ESLint |

### Datos de demo
Dentro de la aplicación, el botón **"Cargar datos demo"** en el header limpia la base de datos y carga un conjunto de tareas y hábitos de ejemplo para explorar todas las funcionalidades.

---

## 🎨 Catálogo de 11 Estilos Visuales

Los estilos están definidos con tokens semánticos `--ui-*` y pueden mezclarse con `data-style="<id>"` en el elemento `<html>`. La firma cálida de **clay** se mantiene como base; los demás estilos amplían el abanico ofreciendo personalidades distintas, todos con modos light y dark.

| ID | Base | Acción | Acento | light bg | dark bg | Filosofía |
|---|---|---|---|---|---|---|
| `clay` | Actual | Claymorphism + relieve orgánico | `#c9956a` | `#f5f0e8` | `#0d0a08` | Cálido, táctil, uso diario |
| `brutal` | Swiss grid + sombra dura | `#ff5a5f` | `#f4f1ea` | `#121212` | Estructuras honestas, sin filtros |
| `editorial` | Lectura y enfoque | `#6f42c1` | `#faf8f3` | `#111210` | Lectura, tiposetting digital |
| `glass` | Efecto translúcido | `#00d4aa` | `#eef2ff` | `#0b1020` | Étere, ligereza visual |
| `terminal` | Modo desarrollador | `#6ee787` | `#f2f5ec` | `#07100b` | Productividad terminal, audaz |
| `lofi` | Ambiente relajado | `#a3e4d7` | `#f6efe3` | `#181512` | Auténtico, sin pretensiones |
| `nordic` | Minimalismo escandinavo | `#b48ead` | `#f7f8f5` | `#111614` | Simple, ordenado |
| `blueprint` | Estructuras limpias | `#3b82f6` | `#f4f7fa` | `#091521` | Organizado, sistema |
| `pop` | Diseño vibrante y divertido | `#ec4899` | `#fff7ed` | `#1b1020` | Alegre, lúdico |
| `noir` | Modo oscuro sofisticado | `#18181b` | `#f6f4f0` | `#0c0c0c` | Sofisticado, profundo |
| `synth` | Futurismo digital | `#a855f7` | `#f5f1ff` | `#090518` | Digital, synthwave |

### Mezcla de reglas (por estilo)

1. **Una base + una textura + un acento** — cada estilo combina un sistema base, una textura visual y un color de acento coherente.
2. **Un solo sistema de profundidad** — no mezclar blur de glass con sombras duras de brutal.
3. **Un solo sistema de tipografía** — Display + body, máximo un tercer mono para datos.
4. **Un solo lenguaje de movimiento** — clay rebota, editorial apenas se mueve, terminal parpadea, synth hace glow.
5. **Accesibilidad manda** — contraste validado con axe; el estilo no excusa texto ilegible.
6. **Cada estilo tokeniza todo** — hex solo en su archivo `src/styles/themes/<id>.css`.

### Tokens semánticos

Todo color pasa por tokens `--ui-*` en `src/styles/themes/tokens.css`. Hex solo en archivos de tema (excepción: mapa de bootstrap en `index.html`).

### Seleccionar estilo

Usa el selector de apariencia (Radix Dialog con 11 tarjetas) que persiste en `localStorage` con la clave `ritmo:style`. El diálogo se mantiene abierto al elegir para comparar estilos al instante.

---

## 📐 Responsive

| Breakpoint | Comportamiento |
|---|---|
| Mobile (`< md`) | Columnas Kanban en stack vertical |
| Tablet (`md`) | Columnas Kanban en fila horizontal |
| Desktop (`xl`) | Tasks ocupa 2/3, Habits ocupa 1/3 |
| Ultra-wide | Layout fijo a `max-w-7xl` centrado |

---

## 🔧 Configuración del proyecto

### `vite.config.ts`
```ts
plugins: [react(), tailwindcss()]  // Plugin nativo de TW v4 para Vite
resolve: { alias: { '@': './src' } }  // Alias de paths
```

### `tsconfig.app.json`
- Target: ES2020
- Paths alias `@/*` → `./src/*`
- Strict mode habilitado

---

## 📁 Convenciones del código

- **Componentes**: PascalCase, archivos `.tsx`
- **Stores**: camelCase con prefijo `use`, archivos `.ts`
- **Tipos**: interfaces en `src/types/index.ts`
- **Imports**: path alias `@/` para evitar rutas relativas largas
- **Estado**: nunca mutación directa; siempre a través del store Zustand
- **DB**: todas las operaciones de IndexedDB centralizadas en `src/db/database.ts`
