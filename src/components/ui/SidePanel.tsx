/**
 * Right-docked panel for CRUD/detail beside main content (no full-viewport overlay).
 * Parent should use a flex row so the canvas shifts left when this is mounted.
 */
import type { ReactNode } from "react";
import { useEffect } from "react";
import { Button } from "@/components/ui/Button";

type SidePanelProps = {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
};

export function SidePanel({ open, title, onClose, children, footer }: SidePanelProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="flex h-full min-h-0 w-full min-w-0 flex-1 flex-col bg-[var(--color-surface-0)]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="side-panel-title"
    >
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--color-border)]/80 bg-[var(--color-surface-1)] px-3 py-3 sm:px-4">
        <h2
          id="side-panel-title"
          className="truncate text-sm font-semibold tracking-tight text-[var(--color-text)]"
        >
          {title}
        </h2>
        <Button type="button" variant="ghost" className="!min-h-8 shrink-0 px-2.5 text-xs" onClick={onClose}>
          Close
        </Button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-4 sm:px-4">
        <div className="space-y-4">{children}</div>
      </div>
      {footer ? (
        <div className="shrink-0 border-t border-[var(--color-border)]/80 bg-[var(--color-surface-1)] px-3 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-4 sm:pb-3">
          {footer}
        </div>
      ) : null}
    </div>
  );
}
