"use client"

import * as React from "react"
import * as DialogPrimitive from "@radix-ui/react-dialog"
import { cn } from "@/lib/utils"
import { useAppearance } from "@/hooks/useAppearance"
import { STYLE_DESIGN_META } from "@/lib/styleMeta"
import { StyleIcon } from "@/components/ui/StyleIcon"

const Dialog = DialogPrimitive.Root
const DialogTrigger = DialogPrimitive.Trigger
const DialogPortal = DialogPrimitive.Portal
const DialogClose = DialogPrimitive.Close

const DialogOverlay = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>
>(({ className, ...props }, ref) => {
  const { style } = useAppearance()
  const overlayClass =
    style === "glass"
      ? "bg-black/60 backdrop-blur-md"
      : style === "brutal"
        ? "bg-black/55"
        : style === "terminal"
          ? "bg-black/75"
          : style === "noir"
            ? "bg-black/72 backdrop-blur-sm"
            : style === "synth"
              ? "bg-black/65 backdrop-blur-sm"
              : "bg-black/40 backdrop-blur-[2px]"

  return (
    <DialogPrimitive.Overlay
      ref={ref}
      className={cn(
        "fixed inset-0 z-[10000] animate-fade-in",
        overlayClass,
        className,
      )}
      {...props}
    />
  )
})
DialogOverlay.displayName = DialogPrimitive.Overlay.displayName

const DialogContent = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content>
>(({ className, children, style: inlineStyle, ...props }, ref) => {
  const { style } = useAppearance()
  const meta = STYLE_DESIGN_META[style]
  const hasMaxWidth = typeof className === "string" && /\bmax-w-/.test(className)

  return (
    <DialogPortal>
      <DialogOverlay />
      <DialogPrimitive.Content
        ref={ref}
        className={cn(
          "modal-frame fixed left-1/2 z-[10001] flex flex-col w-[calc(100%-2rem)] -translate-x-1/2 shadow-2xl surface-card overflow-hidden",
          !hasMaxWidth && "max-w-lg",
          className,
        )}
        style={{ position: 'fixed', top: '5vh', maxHeight: '90vh', ...inlineStyle }}
        {...props}
      >
        {/* Chrome bar unica por estilo */}
        <div className="modal-chrome flex items-center justify-between px-4 py-2 text-[11px] font-semibold shrink-0 select-none">
          <div className="flex items-center gap-2 min-w-0">
            {style === "terminal" && (
              <span className="inline-flex gap-1 text-[10px]" aria-hidden="true">
                <span className="w-2.5 h-2.5 inline-block border border-accent bg-accent/30" />
                <span className="w-2.5 h-2.5 inline-block border border-accent" />
                <span className="w-2.5 h-2.5 inline-block border border-accent" />
              </span>
            )}
            {style === "glass" && (
              <span className="inline-flex gap-1.5" aria-hidden="true">
                <span className="w-2.5 h-2.5 rounded-full bg-white/20" />
                <span className="w-2.5 h-2.5 rounded-full bg-white/15" />
                <span className="w-2.5 h-2.5 rounded-full bg-white/10" />
              </span>
            )}
            {style === "brutal" && (
              <span className="px-1.5 py-0.5 text-[10px] bg-black text-white font-black" aria-hidden="true">
                !
              </span>
            )}
            {style === "pop" && (
              <span className="inline-flex gap-1" aria-hidden="true">
                <span className="w-2.5 h-2.5 rounded-full bg-priority-high" />
                <span className="w-2.5 h-2.5 rounded-full bg-priority-medium" />
                <span className="w-2.5 h-2.5 rounded-full bg-priority-low" />
              </span>
            )}
            {style === "blueprint" && (
              <span className="text-[10px] opacity-80" aria-hidden="true">
                [+]
              </span>
            )}
            {style === "synth" && (
              <span className="w-2 h-2 rotate-45 bg-accent-2 inline-block shrink-0" aria-hidden="true" />
            )}
            <span className="truncate uppercase tracking-wider">{meta.dialogTag}</span>
          </div>

          <DialogPrimitive.Close
            className={cn(
              "inline-flex items-center justify-center w-7 h-7 transition-opacity opacity-75 hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              style === "brutal"
                ? "border-2 border-[#111111] bg-white text-[#111111] font-bold"
                : style === "pop"
                  ? "rounded-full bg-surface-elevated"
                  : style === "glass"
                    ? "rounded-full hover:bg-white/10"
                    : "rounded-sm",
            )}
          >
            <StyleIcon name="close" className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="sr-only">Cerrar</span>
          </DialogPrimitive.Close>
        </div>

        <div className="grid gap-4 p-6 overflow-y-auto flex-1">
          {children}
        </div>
      </DialogPrimitive.Content>
    </DialogPortal>
  )
})
DialogContent.displayName = DialogPrimitive.Content.displayName

const DialogHeader = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn(
      "flex flex-col space-y-1.5 text-center sm:text-left",
      className,
    )}
    {...props}
  />
)
DialogHeader.displayName = "DialogHeader"

const DialogFooter = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn(
      "flex flex-col-reverse sm:flex-row sm:justify-end sm:space-x-2",
      className,
    )}
    {...props}
  />
)
DialogFooter.displayName = "DialogFooter"

const DialogTitle = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Title
    ref={ref}
    className={cn(
      "text-lg font-semibold leading-none tracking-tight font-display",
      className,
    )}
    {...props}
  />
))
DialogTitle.displayName = DialogPrimitive.Title.displayName

const DialogDescription = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Description
    ref={ref}
    className={cn("text-sm text-text-secondary", className)}
    {...props}
  />
))
DialogDescription.displayName = DialogPrimitive.Description.displayName

export {
  Dialog,
  DialogPortal,
  DialogOverlay,
  DialogTrigger,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
}
