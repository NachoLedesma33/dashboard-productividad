import { useToastListener, type Toast } from "@/lib/toast";
import { useAppearance } from "@/hooks/useAppearance";
import { StyleIcon, type AppIconName } from "@/components/ui/StyleIcon";

const iconMap: Record<Toast["type"], AppIconName> = {
  success: "check",
  error: "close",
  info: "sparkles",
};

export function Toaster() {
  const toasts = useToastListener();
  const { style } = useAppearance();

  return (
    <div
      className="fixed bottom-6 right-6 z-[9999] flex flex-col gap-2.5 pointer-events-none max-w-sm w-full"
      role="status"
      aria-live="polite"
      aria-atomic="true"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className="toast-item flex items-center gap-2.5 px-4 py-3 pr-5 text-sm font-semibold pointer-events-auto animate-toast-enter"
          style={{
            background: style === "brutal" ? undefined : "var(--ui-toast)",
            color: style === "brutal" ? undefined : "var(--ui-text)",
            boxShadow: style === "brutal" ? undefined : "var(--ui-card-shadow)",
          }}
        >
          <StyleIcon name={iconMap[t.type]} className="w-4 h-4 shrink-0 text-accent" />
          <span className="min-w-0">
            {style === "terminal" ? `[${t.type.toUpperCase()}] ${t.message}` : t.message}
          </span>
        </div>
      ))}
    </div>
  );
}
