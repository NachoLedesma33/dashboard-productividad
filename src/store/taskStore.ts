import { create, type StateCreator } from 'zustand';
import { getDb } from '@/db/lazyDb';
import { scheduleTaskSync } from '@/lib/taskSync';
import type { Task, CompletionLogEntry } from '@/types';

interface TaskState {
  tasks: Task[];
  completionLog: CompletionLogEntry[];
  isLoading: boolean;
  fetchTasks: () => Promise<void>;
  addTask: (title: string, priority: Task['priority'], recurringDays?: number[], project?: string) => Promise<void>;
  toggleTask: (id: string) => Promise<void>;
  updateTask: (
    id: string,
    changes: Partial<Pick<Task, 'title' | 'priority' | 'recurringDays' | 'reminderAt' | 'reminderMessage' | 'project'>>
  ) => Promise<void>;
  updatePriority: (id: string, priority: Task['priority']) => Promise<void>;
  reorderTasks: (tasks: Task[]) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;
}

type TaskStateCreator = StateCreator<TaskState>;

const devLogger: (config: TaskStateCreator) => TaskStateCreator = (config) => (set, get, api) => {
  const originalSet = set;
  const loggedSet: typeof set = (partial) => {
    if (import.meta.env.DEV) {
      console.log('[TaskStore] Updating state');
    }
    return originalSet(partial);
  };
  return config(loggedSet, get, api);
};

export const useTaskStore = create<TaskState>()(devLogger((set, get) => ({
  tasks: [],
  completionLog: [],
  isLoading: false,

  fetchTasks: async () => {
    set({ isLoading: true });
    try {
      const { getAllTasks, getCompletionLogs, updateTask, deleteTask, formatDateKey, addCompletionLog } = await getDb();
      const [tasks, completionLog] = await Promise.all([
        getAllTasks(),
        getCompletionLogs(),
      ]);

      const today = new Date();
      const todayKey = formatDateKey(today);
      const todayDay = today.getDay();

      // Backfill: ensure every completed task with a completedAt has a completionLog entry (parallelized)
      const existingEntries = new Set(completionLog.map(e => `${e.taskId}:${e.dateKey}`));
      const backfillOps: Promise<unknown>[] = [];
      for (const task of tasks) {
        if (!task.completed || !task.completedAt) continue;
        const completedDate = new Date(task.completedAt);
        const taskDayKey = formatDateKey(completedDate);
        const key = `${task.id}:${taskDayKey}`;
        if (!existingEntries.has(key)) {
          backfillOps.push(addCompletionLog(task.id, completedDate));
          completionLog.push({ id: Date.now() + Math.random(), taskId: task.id, dateKey: taskDayKey, createdAt: new Date() });
          existingEntries.add(key);
        }
      }
      if (backfillOps.length > 0) {
        await Promise.all(backfillOps);
      }

      // Sync completionLog → localStorage daily counter (survives DB resets)
      try {
        const fresh: Record<string, number> = {};
        for (const entry of completionLog) {
          fresh[entry.dateKey] = (fresh[entry.dateKey] || 0) + 1;
        }
        const saved = JSON.parse(localStorage.getItem('dailyCounts') || '{}');
        // Remove entries older than 7 days to prevent stale inflation
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
        const cutoff = formatDateKey(sevenDaysAgo);
        for (const key of Object.keys(saved)) {
          if (key < cutoff) {
            delete saved[key];
          }
        }
        // Overwrite matching keys with completionLog data
        for (const [key, count] of Object.entries(fresh)) {
          saved[key] = count;
        }
        localStorage.setItem('dailyCounts', JSON.stringify(saved));
      } catch { /* localStorage unavailable */ }

      const toDelete: string[] = [];
      const toUncheck: string[] = [];

      for (const task of tasks) {
        if (!task.completed) continue;
        if (!task.completedAt) continue;

        const taskDayKey = formatDateKey(new Date(task.completedAt));
        if (taskDayKey !== todayKey) {
          const hasSchedule = task.recurringDays && task.recurringDays.length > 0;
          if (hasSchedule && task.recurringDays!.includes(todayDay)) {
            toUncheck.push(task.id);
          } else {
            toDelete.push(task.id);
          }
        }
      }

      const toDeleteSet = new Set(toDelete);
      const toUncheckSet = new Set(toUncheck);
      const parallelWrites: Promise<unknown>[] = [];
      for (const id of toDeleteSet) parallelWrites.push(deleteTask(id));
      for (const id of toUncheckSet) parallelWrites.push(updateTask(id, { completed: false, completedAt: null }));
      if (parallelWrites.length > 0) {
        await Promise.all(parallelWrites);
      }

      const mappedTasks: Task[] = [];
      for (const t of tasks) {
        if (toDeleteSet.has(t.id)) continue;
        mappedTasks.push(toUncheckSet.has(t.id) ? { ...t, completed: false, completedAt: null } : t);
      }

      set({ tasks: mappedTasks, completionLog, isLoading: false });
      scheduleTaskSync(mappedTasks);
    } catch (error) {
      console.error('[TaskStore] Fetch error:', error);
      set({ isLoading: false });
    }
  },

  addTask: async (title, priority, recurringDays, project) => {
    const newTask: Task = {
      id: crypto.randomUUID(),
      title,
      priority,
      completed: false,
      completedAt: null,
      createdAt: new Date(),
      recurringDays: recurringDays && recurringDays.length > 0 ? recurringDays : undefined,
      project: project?.trim() || undefined,
    };

    const { addTask: dbAddTask } = await getDb();
    await dbAddTask(newTask);
    set((state) => ({ tasks: [...state.tasks, newTask] }));
    scheduleTaskSync(get().tasks);
  },

  toggleTask: async (id) => {
    const task = get().tasks.find((t) => t.id === id);
    if (!task) return;

    const { updateTask: dbUpdateTask, addCompletionLog, removeTodayCompletionLog, formatDateKey } = await getDb();

    const updatedCompleted = !task.completed;
    const updatedCompletedAt = updatedCompleted ? new Date() : null;

    await dbUpdateTask(id, { completed: updatedCompleted, completedAt: updatedCompletedAt });

    if (updatedCompleted) {
      await addCompletionLog(id);
      const dateKey = formatDateKey(new Date());
      try {
        const counts = JSON.parse(localStorage.getItem('dailyCounts') || '{}');
        counts[dateKey] = (counts[dateKey] || 0) + 1;
        localStorage.setItem('dailyCounts', JSON.stringify(counts));
      } catch { /* localStorage unavailable */ }
      set((state) => ({
        tasks: state.tasks.map((t) =>
          t.id === id ? { ...t, completed: updatedCompleted, completedAt: updatedCompletedAt } : t
        ),
        completionLog: [
          ...state.completionLog,
          { id: Date.now(), taskId: id, dateKey, createdAt: new Date() },
        ],
      }));
      scheduleTaskSync(get().tasks);
    } else {
      await removeTodayCompletionLog(id);
      const dateKey = formatDateKey(new Date());
      try {
        const counts = JSON.parse(localStorage.getItem('dailyCounts') || '{}');
        if (counts[dateKey] > 0) counts[dateKey]--;
        if (counts[dateKey] <= 0) delete counts[dateKey];
        localStorage.setItem('dailyCounts', JSON.stringify(counts));
      } catch { /* localStorage unavailable */ }
      set((state) => ({
        tasks: state.tasks.map((t) =>
          t.id === id ? { ...t, completed: updatedCompleted, completedAt: updatedCompletedAt } : t
        ),
        completionLog: state.completionLog.filter(
          (entry) => !(entry.taskId === id && entry.dateKey === dateKey)
        ),
      }));
      scheduleTaskSync(get().tasks);
    }
  },

  updateTask: async (id, changes) => {
    const { updateTask: dbUpdateTask } = await getDb();
    await dbUpdateTask(id, changes);

    set((state) => ({
      tasks: state.tasks.map((t) => (t.id === id ? { ...t, ...changes } : t)),
    }));
    scheduleTaskSync(get().tasks);
  },

  updatePriority: async (id, priority) => {
    const { updateTask: dbUpdateTask } = await getDb();
    await dbUpdateTask(id, { priority });

    set((state) => ({
      tasks: state.tasks.map((t) => (t.id === id ? { ...t, priority } : t)),
    }));
    scheduleTaskSync(get().tasks);
  },

  reorderTasks: async (tasks) => {
    set({ tasks });
    const { bulkUpdateTasks } = await getDb();
    await bulkUpdateTasks(tasks);
    scheduleTaskSync(get().tasks);
  },

  deleteTask: async (id) => {
    const { deleteTask: dbDeleteTask } = await getDb();
    await dbDeleteTask(id);

    set((state) => ({
      tasks: state.tasks.filter((t) => t.id !== id),
    }));
    scheduleTaskSync(get().tasks);
  },
})));
