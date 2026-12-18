import { memo, useCallback } from "react";
import type { Task, Priority } from "@/types";
import { useAppearance } from "@/hooks/useAppearance";
import { STYLE_DESIGN_META } from "@/lib/styleMeta";
import { StyleIcon } from "@/components/ui/StyleIcon";
import { cn } from "@/lib/utils";

interface TaskCardProps {
  task: Task;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
  onEdit?: (id: string) => void;
}

const priorityStyles: Record<
  Priority,
  { bg: string; text: string; bar: string }
> = {
  high: {
    bg: "clay-high",
    text: "text-[var(--ui-priority-high-text)]",
    bar: "bg-priority-high",
  },
  medium: {
    bg: "clay-medium",
    text: "text-[var(--ui-priority-medium-text)]",
    bar: "bg-priority-medium",
  },
  low: {
    bg: "clay-low",
    text: "text-[var(--ui-priority-low-text)]",
    bar: "bg-priority-low",
  },
};

export const TaskCard = memo(function TaskCard({
  task,
  onToggle,
  onDelete,
  onEdit,
}: TaskCardProps) {
  const { style } = useAppearance();
  const meta = STYLE_DESIGN_META[style];
  const cfg = priorityStyles[task.priority];

  const handleToggle = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      onToggle(task.id);
    },
    [onToggle, task.id],
  );

  const handleEdit = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      onEdit?.(task.id);
    },
    [onEdit, task.id],
  );

  const handleDelete = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      onDelete(task.id);
    },
    [onDelete, task.id],
  );

  const cardShape =
    style === "brutal"
      ? "rounded-none border-2 border-[var(--ui-border)] bg-[var(--ui-surface-2)] shadow-[3px_3px_0_var(--ui-border)] hover:-translate-x-0.5 hover:-translate-y-0.5"
      : style === "terminal"
        ? "rounded-none border border-dashed border-[var(--ui-border)] bg-transparent hover:border-accent px-3 py-2"
        : style === "editorial"
          ? "rounded-none border-b border-[var(--ui-border)] bg-transparent px-2 py-3 hover:bg-[var(--ui-surface-2)]"
          : style === "glass"
            ? "rounded-2xl border border-white/10 bg-[var(--ui-surface-2)] hover:border-white/25 hover:-translate-y-0.5"
            : style === "lofi"
              ? "rounded-md border border-dashed border-[var(--ui-border)] bg-[var(--ui-surface-2)] hover:-rotate-[0.5deg]"
              : style === "nordic"
                ? "rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface)] hover:bg-[var(--ui-surface-2)]"
                : style === "blueprint"
                  ? "rounded-[2px] border border-dashed border-[color-mix(in_srgb,var(--ui-accent)_45%,var(--ui-border))] bg-[var(--ui-surface-2)] px-3 py-2.5"
                  : style === "pop"
                    ? "rounded-full border-2 border-[var(--ui-border)] bg-[var(--ui-surface-2)] shadow-[0_3px_0_color-mix(in_srgb,var(--ui-accent)_28%,transparent)] hover:-translate-y-0.5 px-4 py-2.5"
                    : style === "noir"
                      ? "rounded-none border-b border-[var(--ui-border)] bg-transparent px-2 py-3 hover:border-b-[var(--ui-accent)]"
                      : style === "synth"
                        ? "rounded-lg border border-[color-mix(in_srgb,var(--ui-accent)_40%,var(--ui-border))] bg-[var(--ui-surface-2)] hover:border-accent-2 hover:shadow-[0_0_14px_color-mix(in_srgb,var(--ui-accent-2)_28%,transparent)]"
                        : `${cfg.bg} rounded-xl hover:-translate-y-0.5`;

  const checkboxShape =
    style === "pop"
      ? "rounded-full border-2"
      : style === "brutal"
        ? "rounded-none border-2 border-[var(--ui-border)]"
        : style === "terminal" || style === "blueprint" || style === "editorial" || style === "noir"
          ? "rounded-none border"
          : style === "glass"
            ? "rounded-full border"
            : "rounded-md border-2";

  const badgeShape =
    style === "pop" || style === "nordic" || style === "glass"
      ? "rounded-full"
      : style === "brutal"
        ? "rounded-none border-2 border-[#111111] font-black uppercase -rotate-2"
        : style === "terminal" || style === "blueprint" || style === "editorial" || style === "noir"
          ? "rounded-none border border-[var(--ui-border)] font-mono"
          : "rounded-md";

  const shortId = task.id.slice(0, 4).toUpperCase();

  return (
    <div
      className={cn(
        "group relative flex items-center gap-2.5 px-3.5 py-2.5 transition-all duration-200 cursor-grab active:cursor-grabbing",
        cardShape,
      )}
      style={
        style === "clay"
          ? { boxShadow: "var(--ui-card-shadow)" }
          : undefined
      }
    >
      {/* Barra lateral sutil en nordic */}
      {style === "nordic" && (
        <span className={cn("w-1 self-stretch rounded-full shrink-0", cfg.bar)} aria-hidden="true" />
      )}

      {/* Toggle */}
      <button
        data-no-dnd
        onClick={handleToggle}
        aria-label="Completar tarea"
        aria-pressed={task.completed}
        className={cn(
          "shrink-0 flex items-center justify-center transition-all duration-200 active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
          style === "terminal" ? "w-auto h-auto border-0 px-0 font-mono text-xs text-accent" : cn("w-5 h-5", checkboxShape),
          style !== "terminal" && (task.completed ? "bg-accent border-accent text-[var(--ui-on-accent)]" : "border-text-muted hover:border-accent"),
        )}
      >
        {style === "terminal" ? (
          <span>{task.completed ? "[x]" : "[ ]"}</span>
        ) : (
          task.completed && (
            <svg
              className="w-3 h-3"
              fill="none"
              viewBox="0 0 12 12"
              stroke="currentColor"
              strokeWidth={style === "noir" || style === "editorial" ? 1.75 : 2.5}
              aria-hidden="true"
            >
              <path
                className="animate-draw-check"
                strokeLinecap={style === "brutal" || style === "blueprint" ? "square" : "round"}
                strokeLinejoin={style === "brutal" || style === "blueprint" ? "miter" : "round"}
                d="M2 6l3 3 5-5"
                strokeDasharray="12"
                strokeDashoffset="0"
              />
            </svg>
          )
        )}
      </button>

      {/* Blueprint ID tag */}
      {style === "blueprint" && (
        <span className="shrink-0 font-mono text-[10px] text-accent opacity-80">
          #{shortId}
        </span>
      )}

      {/* Title */}
      <span
        className={cn(
          "flex-1 text-sm leading-snug min-w-0 break-words transition-all duration-200",
          style === "terminal" && "font-mono text-xs",
          style === "noir" && "tracking-wide",
          style === "brutal" && "font-semibold",
          style === "editorial" && "font-display text-[15px]",
          task.completed ? "line-through text-text-muted" : "text-text-primary font-medium",
        )}
      >
        {task.title}
      </span>

      {/* Reminder icon */}
      {task.reminderAt && !task.completed && (
        <span
          data-no-dnd
          className="shrink-0 flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-medium text-accent bg-accent/10 rounded-md"
          title={task.reminderMessage || `Recordatorio: ${new Date(task.reminderAt).toLocaleString("es")}`}
        >
          <StyleIcon name="bell" className="w-3 h-3" aria-hidden="true" />
        </span>
      )}

      {/* Priority badge */}
      <span
        data-no-dnd
        className={cn(
          "shrink-0 px-2 py-0.5 text-[10px] font-semibold transition-all duration-200",
          badgeShape,
          style === "editorial" || style === "noir"
            ? "bg-transparent text-text-muted"
            : cn(cfg.bg, cfg.text),
        )}
      >
        {meta.priorityLabels[task.priority]}
      </span>

      {/* Actions */}
      <button
        data-no-dnd
        onClick={handleEdit}
        className="w-6 h-6 shrink-0 flex items-center justify-center text-text-muted hover:text-accent rounded-lg transition-all duration-200 opacity-0 group-hover:opacity-70 hover:!opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label="Editar tarea"
      >
        <StyleIcon name="pencil" className="w-3.5 h-3.5" aria-hidden="true" />
      </button>

      <button
        data-no-dnd
        onClick={handleDelete}
        className="w-6 h-6 shrink-0 flex items-center justify-center text-text-muted hover:text-priority-high rounded-lg transition-all duration-200 opacity-0 group-hover:opacity-70 hover:!opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label="Eliminar tarea"
      >
        <StyleIcon name="close" className="w-3.5 h-3.5" aria-hidden="true" />
      </button>
    </div>
  );
});
