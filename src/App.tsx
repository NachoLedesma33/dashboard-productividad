import { useEffect, useCallback, useMemo, useState, lazy, Suspense } from "react";
import { useTaskStore } from "@/store/taskStore";
import { useHabitStore } from "@/store/habitStore";
import { useCalendarStore } from "@/store/calendarStore";
import { useNotifications } from "@/hooks/useNotifications";
import type { Insight } from "@/utils/analytics/insightsEngine";
import { Link2, Copy, Check, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { activatePersonalSync, deactivatePersonalSync, getSyncStatus, rotatePersonalSync, setSyncToken, syncTasksNow } from "@/lib/taskSync";
import { buildAgentInstructions, buildMcpUrl } from "@/lib/agentInstructions";
import { resolveProject } from "@/types";
import { Toaster } from "@/components/ui/Toaster";
import { toast } from "@/lib/toast";
import { PlanDelDia } from "@/components/ui/PlanDelDia";
import { NotificationSettingsDialog } from "@/components/notifications/NotificationSettings";
import { AppearancePicker } from "@/components/ui/AppearancePicker";
import { AppFooter } from "@/components/ui/AppFooter";
import { StyleIcon } from "@/components/ui/StyleIcon";
import { useAppearance } from "@/hooks/useAppearance";
import { STYLE_DESIGN_META } from "@/lib/styleMeta";
import { cn } from "@/lib/utils";
import { scheduleTaskReminder, cancelTaskReminder, scheduleItemReminder, cancelItemReminder } from "@/utils/notifications/scheduler";
import { subscribeToPush, scheduleReminder, cancelReminder } from "@/utils/notifications/pushManager";

const TaskBoard = lazy(() => import("@/components/tasks/TaskBoard").then((m) => ({ default: m.TaskBoard })));
const HabitTracker = lazy(() => import("@/components/habits/HabitTracker").then((m) => ({ default: m.HabitTracker })));
const HabitHeatmap = lazy(() => import("@/components/habits/HabitHeatmap").then((m) => ({ default: m.HabitHeatmap })));
const InsightsPanel = lazy(() => import("@/components/ui/InsightsPanel").then((m) => ({ default: m.InsightsPanel })));
const ProductivityChart = lazy(() => import("@/components/charts/ProductivityChart").then((m) => ({ default: m.ProductivityChart })));
const CalendarView = lazy(() => import("@/components/calendar/CalendarView").then((m) => ({ default: m.CalendarView })));

type Priority = "low" | "medium" | "high";

const DAY_NAMES = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const MONTH_NAMES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

function TaskBoardSkeleton() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {["Alta", "Media", "Baja"].map((label) => (
        <div key={label} className="space-y-3">
          <div className="flex items-center gap-2">
            <div className="h-5 w-2 rounded-full bg-surface-elevated animate-pulse" />
            <span className="text-sm font-semibold text-text-secondary">{label}</span>
          </div>
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-[88px] bg-surface-elevated rounded-xl animate-pulse p-4">
              <div className="h-3 w-3/4 bg-[var(--ui-inset-top)] rounded animate-pulse mb-2" />
              <div className="h-2 w-1/3 bg-[var(--ui-inset-top)] rounded animate-pulse" />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

function App() {
  const { style } = useAppearance();
  const meta = STYLE_DESIGN_META[style];
  const { settings: notifSettings, permission: notifPermission, isSupported: notifSupported, updateSettings: updateNotifSettings, enable: enableNotifications, syncReminders } = useNotifications();

  const {
    tasks,
    completionLog,
    isLoading: tasksLoading,
    fetchTasks,
    addTask,
    toggleTask,
    updateTask,
    updatePriority,
    deleteTask,
    reorderTasks,
  } = useTaskStore();
  const {
    habits,
    isLoading: habitsLoading,
    fetchHabits,
    addHabit,
    updateHabit,
    setHabitReminderTime,
    toggleHabit,
    deleteHabit,
    getTodayStatus,
    getStreak,
  } = useHabitStore();
  const { events, addEvent, updateEvent } = useCalendarStore();

  const [planOpen, setPlanOpen] = useState(false);
  const [syncOpen, setSyncOpen] = useState(false);
  const [syncKind, setSyncKind] = useState<"off" | "personal" | "manual">(() => getSyncStatus().kind);
  const [agentKey, setAgentKey] = useState(() => getSyncStatus().readToken);
  const [manualKeyInput, setManualKeyInput] = useState("");
  const [syncBusy, setSyncBusy] = useState(false);
  const [syncCopied, setSyncCopied] = useState(false);
  const [syncProjectFilter, setSyncProjectFilter] = useState("");
  const [showSyncAdvanced, setShowSyncAdvanced] = useState(false);
  const [showSyncManual, setShowSyncManual] = useState(false);
  const [showAgentKey, setShowAgentKey] = useState(false);
  const [onboarded, setOnboarded] = useState(
    () => localStorage.getItem("ritmo:onboarded") === "1",
  );

  useEffect(() => {
    const runPurge = () => {
      import("@/db/lazyDb").then(({ getDb }) => {
        getDb().then(({ purgeOldCompletionLogs }) => purgeOldCompletionLogs(7));
      });
    };
    const idleId = typeof requestIdleCallback !== "undefined"
      ? requestIdleCallback(runPurge, { timeout: 2500 })
      : undefined;
    const timeoutId = idleId === undefined ? window.setTimeout(runPurge, 1500) : undefined;

    Promise.all([fetchTasks(), fetchHabits()]).then(() => {
      const store = useTaskStore.getState();
      const all = store.tasks.length;
      const done = store.tasks.filter(t => t.completed).length;
      import("@/utils/ai/dailyKickoff").then(({ shouldShowKickoff, getKickoffMessage }) => {
        if (shouldShowKickoff()) {
          toast(getKickoffMessage(all, done, 10), "info");
        }
      });
    });

    return () => {
      if (idleId !== undefined && typeof cancelIdleCallback !== "undefined") cancelIdleCallback(idleId);
      if (timeoutId !== undefined) clearTimeout(timeoutId);
    };
  }, [fetchTasks, fetchHabits]);

  const [insights, setInsights] = useState<Insight[]>([]);

  const pushEnabled = notifSettings.enabled && notifSettings.taskReminders;

  useEffect(() => {
    if (notifSettings.enabled && notifSettings.taskReminders && notifPermission === 'granted') {
      let cancelled = false;
      subscribeToPush().then((ok) => {
        if (!cancelled && !ok) {
          toast("Las notificaciones push remotas no están disponibles. Configura la clave VAPID.", "info");
        }
      });
      return () => { cancelled = true; };
    }
  }, [notifSettings.enabled, notifSettings.taskReminders, notifPermission]);

  useEffect(() => {
    syncReminders(tasks, habits);
  }, [tasks, habits, syncReminders]);

  useEffect(() => {
    import("@/utils/analytics/insightsEngine").then((m) => {
      setInsights(m.generateInsights(tasks, habits, completionLog));
    });
  }, [tasks, habits, completionLog]);

  const handleAddTask = useCallback(
    async (title: string, priority: Priority, recurringDays?: number[], reminderAt?: Date | null, reminderMessage?: string, project?: string) => {
      await addTask(title, priority, recurringDays, project);
      const store = useTaskStore.getState();
      const newTask = store.tasks[store.tasks.length - 1];
      if (newTask && reminderAt) {
        await updateTask(newTask.id, { reminderAt, reminderMessage });
        scheduleTaskReminder({ ...newTask, reminderAt, reminderMessage }, notifSettings);
        if (pushEnabled) {
          scheduleReminder(
            { id: newTask.id, title: newTask.title, reminderAt, reminderMessage },
            notifSettings.advanceMinutes,
          );
        }
      }
      toast("Tarea agregada", "success");
    },
    [addTask, updateTask, notifSettings, pushEnabled],
  );

  const handleDeleteTask = useCallback(
    async (id: string) => {
      cancelTaskReminder(id);
      cancelReminder(id);
      await deleteTask(id);
      toast("Tarea eliminada", "info");
    },
    [deleteTask],
  );

  const handleEditTask = useCallback(
    async (id: string, title: string, priority: Priority, recurringDays?: number[], reminderAt?: Date | null, reminderMessage?: string, project?: string) => {
      await updateTask(id, { title, priority, recurringDays, reminderAt, reminderMessage, project });
      const task = useTaskStore.getState().tasks.find((t) => t.id === id);
      if (task) {
        scheduleTaskReminder({ ...task, title, priority, recurringDays, reminderAt, reminderMessage }, notifSettings);
        if (pushEnabled) {
          scheduleReminder(
            { id: task.id, title: task.title, reminderAt, reminderMessage },
            notifSettings.advanceMinutes,
          );
        }
      }
      toast("Tarea actualizada", "success");
    },
    [updateTask, notifSettings, pushEnabled],
  );

  const handlePriorityChange = useCallback(
    async (id: string, priority: Priority) => {
      const task = tasks.find((t) => t.id === id);
      await updatePriority(id, priority);
      const labels: Record<Priority, string> = { high: "Alta", medium: "Media", low: "Baja" };
      toast(task ? `"${task.title}" movida a ${labels[priority]}` : "Prioridad actualizada", "info");
    },
    [updatePriority, tasks],
  );

  const handleReorder = useCallback(
    async (reordered: import("@/types").Task[]) => {
      await reorderTasks(reordered);
    },
    [reorderTasks],
  );

  const refreshSyncState = useCallback(() => {
    const st = getSyncStatus();
    setSyncKind(st.kind);
    setAgentKey(st.readToken);
    if (st.kind !== "off") setSyncProjectFilter("");
    return st;
  }, []);

  const handleActivateSync = async () => {
    setSyncBusy(true);
    try {
      const res = await activatePersonalSync(useTaskStore.getState().tasks);
      if (res.ok) {
        setSyncKind("personal");
        setAgentKey(res.readToken);
        setShowSyncManual(false);
        if (res.pushed) {
          toast("Conexión lista. Copiá las instrucciones y pegalas en tu agente.", "success");
        } else {
          toast("Conexión creada, pero faltó subir tus tareas. Revisá tu internet y volvé a copiar cuando estés online.", "info");
        }
      } else {
        toast(res.error, "error");
      }
    } finally {
      setSyncBusy(false);
    }
  };

  const handleCopyInstructions = async () => {
    if (!agentKey) return;
    const mcpUrl = `${window.location.origin}/api/mcp`;
    const text = buildAgentInstructions({
      mcpUrl,
      agentKey,
      project: syncProjectFilter.trim() || undefined,
    });
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    setSyncCopied(true);
    toast("Instrucciones copiadas. Pegalas en el chat de tu agente.", "success");
    window.setTimeout(() => setSyncCopied(false), 2500);
  };

  const handleRotateSync = async () => {
    setSyncBusy(true);
    try {
      const res = await rotatePersonalSync(useTaskStore.getState().tasks);
      if (res.ok) {
        setAgentKey(res.readToken);
        setSyncCopied(false);
        toast("Claves renovadas. Las instrucciones viejas dejaron de funcionar: copiá las nuevas.", "success");
      } else {
        toast(res.error, "error");
      }
    } finally {
      setSyncBusy(false);
    }
  };

  const handleDisconnectSync = async () => {
    setSyncBusy(true);
    try {
      await deactivatePersonalSync();
      setSyncKind("off");
      setAgentKey("");
      setManualKeyInput("");
      setSyncCopied(false);
      setShowSyncAdvanced(false);
      setShowAgentKey(false);
      toast("Conexión desactivada. Tus tareas siguen guardadas en este navegador.", "info");
    } finally {
      setSyncBusy(false);
    }
  };

  const handleSaveManualKey = async () => {
    const key = manualKeyInput.trim();
    setSyncToken(key);
    if (!key) {
      setSyncKind("off");
      setAgentKey("");
      toast("Conexión desactivada.", "info");
      return;
    }
    setSyncBusy(true);
    try {
      const res = await fetch("/api/tasks-snapshot", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${key}`,
        },
        body: JSON.stringify({ tasks: useTaskStore.getState().tasks }),
      });
      if (res.ok) {
        setSyncKind("manual");
        setAgentKey("");
        syncTasksNow(useTaskStore.getState().tasks);
        toast("Conexión guardada y tareas enviadas.", "success");
      } else {
        setSyncToken("");
        setSyncKind("off");
        toast(
          res.status === 401 || res.status === 403
            ? "Esa clave no coincide con la del servidor."
            : "No se pudo conectar con el servidor. Intentá más tarde.",
          "error",
        );
      }
    } catch {
      setSyncToken("");
      setSyncKind("off");
      toast("Sin respuesta del servidor. Revisá tu conexión.", "error");
    } finally {
      setSyncBusy(false);
    }
  };

  const handleToggleTask = useCallback(
    async (id: string) => {
      const task = tasks.find((t) => t.id === id);
      const wasDone = task?.completed ?? false;
      await toggleTask(id);
      toast(wasDone ? "Tarea desmarcada" : "Tarea completada", "success");
    },
    [toggleTask, tasks],
  );

  const handleAddHabit = useCallback(
    async (name: string) => {
      await addHabit(name);
      toast("Hábito agregado", "success");
    },
    [addHabit],
  );

  const handleEditHabit = useCallback(
    async (id: string, name: string) => {
      await updateHabit(id, name);
      toast("Hábito actualizado", "success");
    },
    [updateHabit],
  );

  const handleDeleteHabit = useCallback(
    async (id: string) => {
      await deleteHabit(id);
      toast("Hábito eliminado", "info");
    },
    [deleteHabit],
  );

  const handleToggleHabit = useCallback(
    async (id: string) => {
      const wasDone = getTodayStatus(id);
      await toggleHabit(id);
      toast(wasDone ? "Hábito desmarcado" : "Hábito completado", "success");
    },
    [toggleHabit, getTodayStatus],
  );

  const handleUpdateTaskReminder = useCallback(
    async (id: string, reminderAt: Date | null, message: string) => {
      await updateTask(id, { reminderAt, reminderMessage: message || undefined });
      const task = useTaskStore.getState().tasks.find((t) => t.id === id);
      cancelTaskReminder(id);
      cancelReminder(id);
      if (task && reminderAt) {
        scheduleTaskReminder({ ...task, reminderAt, reminderMessage: message || undefined }, notifSettings);
        if (pushEnabled) {
          scheduleReminder({ ...task, reminderAt, reminderMessage: message || undefined }, notifSettings.advanceMinutes);
        }
      }
    },
    [updateTask, notifSettings, pushEnabled],
  );

  const handleUpdateEventReminder = useCallback(
    async (id: string, reminderAt: Date | null, message: string) => {
      updateEvent(id, { reminderAt, reminderMessage: message || undefined });
      const ev = useCalendarStore.getState().events.find((e) => e.id === id);
      cancelItemReminder(id);
      cancelReminder(id);
      if (ev && reminderAt) {
        scheduleItemReminder(
          { id: ev.id, title: ev.title, reminderAt, reminderMessage: message || undefined },
          notifSettings,
        );
        if (pushEnabled) {
          scheduleReminder(
            { id: ev.id, title: ev.title, reminderAt, reminderMessage: message || undefined },
            notifSettings.advanceMinutes,
          );
        }
      }
    },
    [updateEvent, notifSettings, pushEnabled],
  );

  const handleUpdateHabitReminder = useCallback(
    async (id: string, time: string | null) => {
      await setHabitReminderTime(id, time);
    },
    [setHabitReminderTime],
  );


  const handleWeeklyReport = useCallback(async () => {
    const { generateReport } = await import("@/utils/ai/weeklyReport");
    const report = generateReport(habits, completionLog);
    const blob = new Blob([report], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `reporte-semanal-${new Date().toISOString().slice(0, 10)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    toast("Reporte semanal descargado", "success");
  }, [habits, completionLog]);

  const dismissOnboarding = useCallback(() => {
    localStorage.setItem("ritmo:onboarded", "1");
    setOnboarded(true);
  }, []);

  const handleLoadDemo = useCallback(async () => {
    const { seedDatabase } = await import("@/utils/seedData");
    await seedDatabase();
    if (events.length === 0) {
      const keyFor = (offset: number) => {
        const d = new Date();
        d.setDate(d.getDate() + offset);
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      };
      addEvent("Reunión de equipo", keyFor(0), "reunion");
      addEvent("Entrega de informe", keyFor(1), "tarea");
    }
    await Promise.all([fetchTasks(), fetchHabits()]);
    dismissOnboarding();
    toast("Datos de ejemplo cargados", "success");
  }, [addEvent, dismissOnboarding, events.length, fetchHabits, fetchTasks]);

  const now = new Date();
  const today = `${DAY_NAMES[now.getDay()]}, ${now.getDate()} de ${MONTH_NAMES[now.getMonth()]}`;
  const todayKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;

  const totalTasks = tasks.length;
  const completedTasks = useMemo(() => tasks.filter((t) => t.completed), [tasks]);
  const completedCount = completedTasks.length;
  const rate = totalTasks > 0 ? Math.round((completedCount / totalTasks) * 100) : 0;
  const completedToday = useMemo(
    () =>
      completedTasks.filter((t) => {
        if (!t.completedAt) return false;
        const d = new Date(t.completedAt);
        return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}` === todayKey;
      }).length,
    [completedTasks, todayKey],
  );
  const bestStreak = useMemo(
    () => (habits.length > 0 ? Math.max(...habits.map((h) => getStreak(h.id)), 0) : 0),
    [habits, getStreak],
  );

  const showOnboarding =
    !onboarded && !tasksLoading && !habitsLoading && totalTasks === 0 && habits.length === 0;

  return (
    <div className="min-h-screen px-4 sm:px-6 lg:px-8 py-6 sm:py-8 lg:py-10">
      <div className="max-w-[1600px] mx-auto">
        {/* Header — chrome radical por estilo */}
        <header className="mb-8 sm:mb-10 pt-2 sm:pt-4 animate-slide-in">
          <div className={cn("surface-card app-shell-header p-6 sm:p-7", style === "terminal" && "pt-0 px-0 overflow-hidden")}>
            {style === "terminal" && (
              <div className="flex items-center justify-between px-4 py-2 border-b border-accent/50 bg-accent/10 font-mono text-[11px] text-accent">
                <div className="flex items-center gap-2">
                  <span className="inline-flex gap-1" aria-hidden="true">
                    <span className="w-2.5 h-2.5 border border-accent bg-accent/40 inline-block" />
                    <span className="w-2.5 h-2.5 border border-accent inline-block" />
                    <span className="w-2.5 h-2.5 border border-accent inline-block" />
                  </span>
                  <span>en-ritmo — bash — 120x36</span>
                </div>
                <span className="opacity-75">TTY0</span>
              </div>
            )}
            <div className={cn(
              "flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5",
              style === "terminal" && "p-6 sm:p-7",
              style === "noir" && "sm:items-end",
            )}>
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-3">
                  <span className={cn(
                    "font-bold font-display text-engraved tracking-tight leading-none",
                    style === "noir"
                      ? "text-3xl sm:text-4xl lg:text-5xl tracking-[0.06em] uppercase font-medium"
                      : style === "editorial"
                        ? "text-3xl sm:text-4xl lg:text-5xl italic font-normal"
                        : style === "terminal"
                          ? "text-xl sm:text-2xl font-mono text-accent"
                          : style === "brutal"
                            ? "text-3xl sm:text-4xl lg:text-5xl uppercase"
                            : "text-2xl sm:text-3xl lg:text-4xl",
                  )}>
                    {meta.headerPrefix}En Ritmo
                    {style === "terminal" && (
                      <span className="terminal-cursor inline-block w-2.5 h-5 bg-accent ml-1.5 align-middle" aria-hidden="true" />
                    )}
                  </span>
                  <span className="style-badge px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider">
                    {meta.headerBadge}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <p className={cn(
                    "text-sm sm:text-base text-text-secondary capitalize",
                    style === "terminal" && "font-mono text-xs normal-case text-accent/80",
                    style === "blueprint" && "font-mono text-xs uppercase text-accent",
                    style === "lofi" && "text-lg normal-case",
                  )}
                  style={style === "lofi" ? { fontFamily: "var(--ui-font-accent)" } : undefined}
                  >
                    {today}
                  </p>
                  <span className="hidden sm:inline-block text-border" aria-hidden="true">·</span>
                  <span className={cn(
                    "text-xs sm:text-sm text-text-muted",
                    style === "terminal" && "font-mono text-xs",
                    style === "brutal" && "font-bold tracking-wide text-text-primary",
                  )}>
                    {meta.tagline}
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  onClick={() => setPlanOpen(true)}
                  variant="default"
                  size="lg"
                  className="self-start font-semibold"
                >
                  <StyleIcon name="sparkles" className="w-4 h-4" aria-hidden="true" />
                  Plan del día
                </Button>
                <Button
                  onClick={handleWeeklyReport}
                  variant="outline"
                  size="icon"
                  className="self-start"
                  aria-label="Descargar reporte semanal"
                  title="Descargar reporte semanal"
                >
                  <StyleIcon name="report" className="w-4 h-4" aria-hidden="true" />
                </Button>
                <Button
                  onClick={() => {
                    refreshSyncState();
                    setSyncCopied(false);
                    setSyncOpen(true);
                  }}
                  variant="outline"
                  size="icon"
                  className="self-start relative"
                  aria-label="Conectar asistentes"
                  title={syncKind !== "off" ? "Asistentes conectados" : "Conectar asistentes de IA"}
                >
                  <Link2 className="w-4 h-4" aria-hidden="true" />
                  {syncKind !== "off" && (
                    <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-accent" aria-hidden="true" />
                  )}
                </Button>
                <NotificationSettingsDialog
                  settings={notifSettings}
                  permission={notifPermission}
                  isSupported={notifSupported}
                  onUpdate={updateNotifSettings}
                  onEnable={enableNotifications}
                  tasks={tasks}
                  habits={habits}
                  events={events}
                  onUpdateTaskReminder={handleUpdateTaskReminder}
                  onUpdateEventReminder={handleUpdateEventReminder}
                  onUpdateHabitReminder={handleUpdateHabitReminder}
                />
              </div>
            </div>
          </div>
        </header>

        {showOnboarding && (
          <section
            className="surface-card p-5 mb-8 animate-fade-in"
            role="region"
            aria-label="Primeros pasos"
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <h2 className="text-sm font-bold text-text-primary">Empieza en ritmo</h2>
                <p className="text-sm text-text-secondary">
                  Carga datos de ejemplo para explorar el dashboard, o empieza vacío y crea lo tuyo.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button onClick={handleLoadDemo} size="sm" variant="default">
                  <StyleIcon name="sparkles" className="w-3.5 h-3.5" aria-hidden="true" />
                  Cargar ejemplo
                </Button>
                <Button onClick={dismissOnboarding} size="sm" variant="outline">
                  Empezar vacío
                </Button>
              </div>
            </div>
          </section>
        )}

        {/* Metrics — geometría única por estilo */}
        <div
          className="kpi-grid grid grid-cols-2 lg:grid-cols-4 gap-4 mb-10 animate-slide-in"
          style={{ animationDelay: "0.05s" }}
        >
          {[
            { value: totalTasks, label: "Tareas totales", code: "KPI-01" },
            { value: completedToday, label: "Completadas hoy", code: "KPI-02" },
            { value: `${rate}%`, label: "Tasa de completado", code: "KPI-03" },
            { value: bestStreak, label: "Mejor racha", code: "KPI-04" },
          ].map((kpi) => (
            <div key={kpi.code} className="kpi-tile flex flex-col items-center py-5 px-4 surface-card clip-pebble transition-all duration-200">
              {(style === "blueprint" || style === "terminal") && (
                <span className="font-mono text-[10px] text-accent/70 mb-1 uppercase">
                  {style === "terminal" ? `[${kpi.code}]` : kpi.code}
                </span>
              )}
              <p className="metric-number text-3xl font-bold font-display text-engraved leading-none mb-1.5">
                {kpi.value}
              </p>
              <p className={cn(
                "text-xs text-text-secondary font-medium",
                style === "noir" && "uppercase tracking-[0.14em] text-[10px]",
                style === "brutal" && "uppercase font-bold text-text-primary",
              )}>
                {kpi.label}
              </p>
            </div>
          ))}
        </div>

        {/* Plan del día dialog */}
        <PlanDelDia
          open={planOpen}
          onOpenChange={setPlanOpen}
          tasks={tasks}
          completionLog={completionLog}
        />

        <Dialog open={syncOpen} onOpenChange={setSyncOpen}>
          <DialogContent className="sm:max-w-lg">
            <DialogHeader className="min-w-0">
              <DialogTitle>Conectar asistentes de IA</DialogTitle>
              <DialogDescription className="min-w-0 break-words">
                Que tu agente de IA (OpenCode, Claude Code, Cursor u otro) pueda ver tus tareas pendientes y decirte qué te falta hacer. Solo puede leer: nunca modifica tus tareas.
              </DialogDescription>
            </DialogHeader>

            {syncKind === "personal" && agentKey ? (
              <div className="space-y-4 min-w-0 w-full">
                <div className="flex items-center gap-2 rounded-lg bg-accent/10 px-3 py-2 text-sm font-medium text-text-primary">
                  <span className="w-2 h-2 rounded-full bg-accent shrink-0" aria-hidden="true" />
                  Conexión activa · tus cambios se comparten automáticamente
                </div>

                <ol className="list-decimal list-inside space-y-1 text-xs text-text-secondary">
                  <li>Tocá el botón de abajo para copiar las instrucciones.</li>
                  <li>Abrí tu agente de IA y pegalas en el chat como cualquier mensaje.</li>
                  <li>Esperá a que te confirme que ya está conectado y preguntale por tus pendientes.</li>
                </ol>

                <div className="space-y-1.5">
                  <label htmlFor="sync-project-filter" className="text-xs font-medium text-text-secondary">
                    ¿Solo para un proyecto? (opcional)
                  </label>
                  <Input
                    id="sync-project-filter"
                    list="sync-project-options"
                    value={syncProjectFilter}
                    onChange={(e) => setSyncProjectFilter(e.target.value)}
                    placeholder="Todos los proyectos (por defecto)"
                    maxLength={80}
                  />
                  <datalist id="sync-project-options">
                    {Array.from(new Set(tasks.map((t) => resolveProject(t)))).sort().map((name) => (
                      <option key={name} value={name} />
                    ))}
                  </datalist>
                </div>

                <Button
                  variant="default"
                  className="w-full min-w-0 h-auto min-h-11 py-2.5 whitespace-normal text-center leading-snug"
                  size="lg"
                  onClick={() => void handleCopyInstructions()}
                  data-testid="copy-agent-instructions"
                >
                  {syncCopied ? <Check className="w-4 h-4 mr-2" aria-hidden="true" /> : <Copy className="w-4 h-4 mr-2" aria-hidden="true" />}
                  {syncCopied ? "¡Copiado! Pegalo en tu agente" : "Copiar instrucciones para mi agente"}
                </Button>

                <p className="text-[11px] text-text-muted break-all">
                  Dirección de conexión: {buildMcpUrl(`${window.location.origin}/api/mcp`, syncProjectFilter)}
                  {window.location.hostname === "localhost" && " (funciona para agentes en esta computadora)"}
                </p>

                <div className="border-t border-surface-border pt-3 space-y-2">
                  <button
                    type="button"
                    onClick={() => setShowSyncAdvanced((v) => !v)}
                    className="text-xs font-medium text-text-secondary hover:text-text-primary underline-offset-2 hover:underline"
                    aria-expanded={showSyncAdvanced}
                  >
                    {showSyncAdvanced ? "Ocultar opciones avanzadas" : "Opciones avanzadas"}
                  </button>

                  {showSyncAdvanced && (
                    <div className="space-y-3 rounded-lg bg-surface-elevated p-3 text-xs text-text-secondary">
                      <div className="space-y-1.5">
                        <p className="font-medium text-text-primary">Renovar claves</p>
                        <p>Si pegaste las instrucciones en un lugar público por error, renovalas: las viejas dejan de servir al instante y vas a tener que pegar las nuevas en tu agente.</p>
                        <Button variant="outline" size="sm" disabled={syncBusy} onClick={() => void handleRotateSync()}>
                          <RefreshCw className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
                          Regenerar claves
                        </Button>
                      </div>

                      <div className="space-y-1.5">
                        <button
                          type="button"
                          onClick={() => setShowAgentKey((v) => !v)}
                          className="font-medium text-text-secondary hover:text-text-primary underline-offset-2 hover:underline"
                          aria-expanded={showAgentKey}
                        >
                          {showAgentKey ? "Ocultar clave de lectura" : "Ver clave manual de lectura"}
                        </button>
                        {showAgentKey && (
                          <p className="font-mono text-[11px] break-all select-all bg-surface-card rounded px-2 py-1.5 text-text-primary">
                            {agentKey}
                          </p>
                        )}
                      </div>

                      <div className="pt-1">
                        <Button variant="ghost" size="sm" disabled={syncBusy} onClick={() => void handleDisconnectSync()}>
                          Desconectar y borrar acceso
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : syncKind === "manual" ? (
              <div className="space-y-4 min-w-0 w-full">
                <p className="text-sm text-text-secondary">
                  Estado: conectado con una clave manual. Tus tareas se comparten automáticamente, pero las instrucciones automáticas para agentes requieren activar la conexión de un clic.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button variant="default" disabled={syncBusy} onClick={() => void handleActivateSync()}>
                    Pasar a conexión de un clic
                  </Button>
                  <Button variant="ghost" disabled={syncBusy} onClick={() => void handleDisconnectSync()}>
                    Desconectar
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-4 min-w-0 w-full">
                <p className="text-xs text-text-secondary">
                  No hace falta que escribas ninguna clave: la app crea tu espacio personal seguro de forma automática. Tus tareas siguen guardadas en este navegador como siempre.
                </p>
                <Button
                  variant="default"
                  size="lg"
                  className="w-full"
                  disabled={syncBusy}
                  onClick={() => void handleActivateSync()}
                  data-testid="activate-sync-button"
                >
                  {syncBusy ? "Activando..." : "Activar conexión"}
                </Button>

                <div className="pt-1 space-y-2">
                  <button
                    type="button"
                    onClick={() => setShowSyncManual((v) => !v)}
                    className="text-xs text-text-muted hover:text-text-secondary underline-offset-2 hover:underline"
                    aria-expanded={showSyncManual}
                  >
                    {showSyncManual ? "Ocultar conexión manual" : "Tengo una clave manual de otro servidor"}
                  </button>
                  {showSyncManual && (
                    <div className="space-y-2 rounded-lg bg-surface-elevated p-3">
                      <Input
                        type="password"
                        autoComplete="off"
                        value={manualKeyInput}
                        onChange={(e) => setManualKeyInput(e.target.value)}
                        placeholder="Pegá tu clave manual"
                        aria-label="Clave manual"
                      />
                      <Button variant="outline" size="sm" disabled={syncBusy} onClick={() => void handleSaveManualKey()}>
                        Guardar y probar
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Main Content */}
        <main className="space-y-8 sm:space-y-10">
          {/* Row: Tasks Kanban + Habits Checklist */}
          <div
            className="grid grid-cols-1 xl:grid-cols-[minmax(0,2.4fr)_minmax(18rem,1fr)] gap-6 sm:gap-8 animate-slide-in"
            style={{ animationDelay: "0.08s" }}
          >
            {/* Task Board */}
            <div className="min-w-0">
              <div className="surface-card p-5 clip-pebble h-full">
                <h2 className="sr-only">Tareas</h2>
                <Suspense fallback={<TaskBoardSkeleton />}>
                  <TaskBoard
                    tasks={tasks}
                    onToggle={handleToggleTask}
                    onDelete={handleDeleteTask}
                    onEditTask={handleEditTask}
                    onPriorityChange={handlePriorityChange}
                    onAddTask={handleAddTask}
                    onReorder={handleReorder}
                  />
                </Suspense>
              </div>
            </div>

            {/* Habits Checklist Panel */}
            <div className="min-w-0">
              <div className="surface-card p-5 h-full">
                <Suspense fallback={<div className="flex items-center justify-center min-h-[200px]"><div className="loading-spinner" /></div>}>
                  <HabitTracker
                    habits={habits}
                    getTodayStatus={getTodayStatus}
                    getStreak={getStreak}
                    onToggle={handleToggleHabit}
                    onDeleteHabit={handleDeleteHabit}
                    onAddHabit={handleAddHabit}
                    onEditHabit={handleEditHabit}
                  />
                </Suspense>
              </div>
            </div>
          </div>

          {/* Full-width Habit Calendar (GitHub-style, anclado a HOY) */}
          <div className="animate-slide-in" style={{ animationDelay: "0.14s" }}>
            <Suspense fallback={<div className="surface-card flex items-center justify-center min-h-[180px]"><div className="loading-spinner" /></div>}>
              <HabitHeatmap
                habits={habits}
                getTodayStatus={getTodayStatus}
                getStreak={getStreak}
              />
            </Suspense>
          </div>

          {/* Calendar + Insights Row */}
          <div
            className="cv-auto grid grid-cols-1 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-6 sm:gap-8 animate-slide-in"
            style={{ animationDelay: "0.18s" }}
          >
            {/* Calendar */}
            <div className="surface-card px-4 py-4 clip-pebble min-w-0">
              <Suspense fallback={<div className="flex items-center justify-center min-h-[200px]"><div className="loading-spinner" /></div>}>
                <CalendarView />
              </Suspense>
            </div>

            {/* Insights */}
            <div className="surface-card p-5 min-w-0">
              <Suspense fallback={<div className="flex items-center justify-center min-h-[200px]"><div className="loading-spinner" /></div>}>
                <InsightsPanel insights={insights} habits={habits} completionLog={completionLog} />
              </Suspense>
            </div>
          </div>

          {/* Productivity Chart */}
          <div
            className="cv-auto animate-slide-in"
            style={{ animationDelay: "0.24s" }}
          >
            <div className="surface-card p-5">
              <Suspense fallback={<div className="flex items-center justify-center min-h-[200px]"><div className="loading-spinner" /></div>}>
                <ProductivityChart
                  completionLog={completionLog}
                  totalTasks={totalTasks}
                  onLoadDemo={handleLoadDemo}
                />
              </Suspense>
            </div>
          </div>
        </main>

        {/* Footer único por estilo */}
        <AppFooter />
      </div>

      <Toaster />

      <AppearancePicker />
    </div>
  );
}

export default App;
