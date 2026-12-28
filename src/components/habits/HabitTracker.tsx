import { memo, useMemo, useState, useRef } from 'react';
import type { Habit } from '@/types';
import { useAppearance } from '@/hooks/useAppearance';
import { STYLE_DESIGN_META } from '@/lib/styleMeta';
import { StyleIcon } from '@/components/ui/StyleIcon';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogClose,
} from '@/components/ui/dialog';

interface HabitTrackerProps {
  habits: Habit[];
  getTodayStatus: (id: string) => boolean;
  getStreak: (id: string) => number;
  onToggle: (id: string) => void;
  onDeleteHabit: (id: string) => void;
  onAddHabit: (name: string) => void;
  onEditHabit: (id: string, name: string) => void;
}

const MiniWeekStrip = memo(function MiniWeekStrip({ habit, style }: { habit: Habit; style: string }) {
  const days = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const completedSet = new Set<number>();
    for (const cd of habit.completionDates) {
      const c = new Date(cd);
      c.setHours(0, 0, 0, 0);
      completedSet.add(c.getTime());
    }
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(today);
      d.setDate(today.getDate() - (6 - i));
      const key = d.getTime();
      return { done: completedSet.has(key), isToday: i === 6, key };
    });
  }, [habit.completionDates]);

  const shape =
    style === 'brutal' || style === 'terminal' || style === 'blueprint' || style === 'noir' || style === 'editorial'
      ? 'rounded-none'
      : style === 'clay' || style === 'lofi' || style === 'pop'
        ? 'rounded-full'
        : 'rounded-[3px]';

  return (
    <div className="flex items-center gap-1 shrink-0" aria-hidden="true">
      {days.map((d) => (
        <span
          key={d.key}
          className={cn(
            'w-2.5 h-2.5 transition-all',
            shape,
            d.done ? 'bg-accent' : 'bg-border/60',
            d.isToday && 'ring-1 ring-accent ring-offset-1 ring-offset-[var(--ui-surface-2)]',
          )}
        />
      ))}
    </div>
  );
});

function AddHabitForm({ onAdd }: { onAdd: (name: string) => void }) {
  const [name, setName] = useState('');
  const closeRef = useRef<HTMLButtonElement>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim()) {
      onAdd(name.trim());
      setName('');
      closeRef.current?.click();
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <Input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Nombre del hábito..."
        aria-label="Nombre del hábito"
        autoFocus
      />
      <div className="flex gap-2 justify-end">
        <DialogClose asChild ref={closeRef}>
          <Button variant="outline">Cancelar</Button>
        </DialogClose>
        <Button type="submit" variant="ghost">Agregar</Button>
      </div>
    </form>
  );
}

function EditHabitForm({
  habit,
  onSave,
}: {
  habit: Habit;
  onSave: (id: string, name: string) => void;
}) {
  const [name, setName] = useState(habit.name);
  const closeRef = useRef<HTMLButtonElement>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim()) {
      onSave(habit.id, name.trim());
      closeRef.current?.click();
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <Input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Nombre del hábito..."
        aria-label="Nombre del hábito"
        autoFocus
      />
      <div className="flex gap-2 justify-end">
        <DialogClose asChild ref={closeRef}>
          <Button variant="outline">Cancelar</Button>
        </DialogClose>
        <Button type="submit" variant="ghost">Guardar</Button>
      </div>
    </form>
  );
}

export const HabitTracker = memo(function HabitTracker({
  habits,
  getTodayStatus,
  getStreak,
  onToggle,
  onDeleteHabit,
  onAddHabit,
  onEditHabit,
}: HabitTrackerProps) {
  const [addOpen, setAddOpen] = useState(false);
  const { style } = useAppearance();
  const meta = STYLE_DESIGN_META[style];

  const rowShape =
    style === 'brutal'
      ? 'rounded-none border-2 border-[var(--ui-border)] shadow-[3px_3px_0_var(--ui-border)] bg-[var(--ui-surface-2)]'
      : style === 'terminal'
        ? 'rounded-none border border-dashed border-[var(--ui-border)] bg-transparent'
        : style === 'editorial' || style === 'noir'
          ? 'rounded-none border-b border-[var(--ui-border)] bg-transparent px-1'
          : style === 'glass'
            ? 'rounded-xl border border-white/10 bg-[var(--ui-surface-2)]'
            : style === 'pop'
              ? 'rounded-full border-2 border-[var(--ui-border)] bg-[var(--ui-surface-2)]'
              : style === 'blueprint'
                ? 'rounded-[2px] border border-dashed border-accent/40 bg-[var(--ui-surface-2)]'
                : style === 'lofi'
                  ? 'rounded-md border border-dashed border-[var(--ui-border)] bg-[var(--ui-surface-2)]'
                  : 'rounded-xl bg-[var(--ui-surface-2)]';

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-bold text-text-primary tracking-tight">
            {style === 'terminal' ? 'HABITS.DAEMON' : 'Hábitos'}
          </h2>
          <span className="text-xs font-semibold text-text-muted bg-surface-elevated rounded-full px-2 py-0.5 metric-number">
            {habits.length}
          </span>
        </div>
        <Dialog open={addOpen} onOpenChange={setAddOpen}>
          <Button
            variant="ghost"
            size="iconSm"
            onClick={() => setAddOpen(true)}
            aria-label="Agregar hábito"
          >
            <StyleIcon name="plus" className="w-3.5 h-3.5" />
          </Button>
          <DialogContent className="sm:max-w-sm">
            <DialogHeader>
              <DialogTitle>Nuevo hábito</DialogTitle>
            </DialogHeader>
            <AddHabitForm onAdd={onAddHabit} />
          </DialogContent>
        </Dialog>
      </div>

      {habits.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center py-10 text-text-muted">
          <StyleIcon name="target" className="w-6 h-6 mb-2 text-text-muted" aria-hidden="true" />
          <p className="text-xs font-medium">{meta.emptyHabitsText}</p>
          <p className="text-xs mt-1 mb-3">Agrega tu primer hábito</p>
          <Button onClick={() => setAddOpen(true)} size="sm" variant="ghost" className="text-text-primary" aria-label="Crear primer hábito">
            Crear hábito
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {habits.map((habit) => {
            const done = getTodayStatus(habit.id);
            const streak = getStreak(habit.id);
            return (
              <div
                key={habit.id}
                className={cn(
                  'group flex items-center gap-3 px-0.25 py-0.5 transition-all duration-200 hover:-translate-y-0.5',
                  rowShape,
                )}
                style={style === 'clay' ? { boxShadow: 'var(--ui-card-shadow)' } : undefined}
              >
                <button
                  onClick={() => onToggle(habit.id)}
                  aria-pressed={done}
                  aria-label="Completar hábito"
                  className={cn(
                    'shrink-0 flex items-center justify-center transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
                    style === 'terminal'
                      ? 'font-mono text-xs text-accent w-auto h-auto border-0'
                      : cn(
                          'w-5 h-5 border-2',
                          style === 'pop' || style === 'glass' ? 'rounded-full' : style === 'brutal' || style === 'blueprint' ? 'rounded-none' : 'rounded-md',
                          done ? 'bg-accent border-accent text-[var(--ui-on-accent)]' : 'border-text-muted hover:border-accent',
                        ),
                  )}
                >
                  {style === 'terminal' ? (
                    <span>{done ? '[x]' : '[ ]'}</span>
                  ) : (
                    done && <StyleIcon name="check" className="w-3 h-3" />
                  )}
                </button>

                <div className="flex-1 min-w-0">
                  <p className={cn(
                    'text-sm font-medium truncate transition-all duration-200',
                    style === 'terminal' && 'font-mono text-xs',
                    done ? 'line-through text-text-muted' : 'text-text-primary',
                  )}>
                    {habit.name}
                  </p>
                  {streak > 0 && (
                    <p className="text-[11px] text-priority-medium font-medium leading-none mt-1 flex items-center gap-1">
                      <StyleIcon name="flame" className="w-3 h-3" aria-hidden="true" />
                      <span className="metric-number">{streak}d</span>
                    </p>
                  )}
                </div>

                <MiniWeekStrip habit={habit} style={style} />

                <Dialog>
                  <DialogTrigger asChild>
                    <button
                      className="w-6 h-6 shrink-0 flex items-center justify-center text-text-muted hover:text-accent rounded-lg transition-all duration-200 opacity-0 group-hover:opacity-70 hover:!opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      aria-label="Editar hábito"
                    >
                      <StyleIcon name="pencil" className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </DialogTrigger>
                  <DialogContent className="sm:max-w-sm">
                    <DialogHeader>
                      <DialogTitle>Editar hábito</DialogTitle>
                    </DialogHeader>
                    <EditHabitForm habit={habit} onSave={onEditHabit} />
                  </DialogContent>
                </Dialog>

                <button
                  onClick={() => onDeleteHabit(habit.id)}
                  className="w-6 h-6 shrink-0 flex items-center justify-center text-text-muted hover:text-priority-high rounded-lg transition-all duration-200 opacity-0 group-hover:opacity-70 hover:!opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  aria-label="Eliminar hábito"
                >
                  <StyleIcon name="close" className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
});
