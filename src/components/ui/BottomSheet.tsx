import type { ReactNode } from "react";
import { useEffect } from "react";
import { Button } from "@/components/ui/Button";

type BottomSheetProps = {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
};

export function BottomSheet({ open, title, onClose, children, footer }: BottomSheetProps) {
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
    <div className="fixed inset-0 z-50 flex flex-col justify-end safe-pb" role="dialog" aria-modal="true">
      <button
        type="button"
        className="absolute inset-0 z-0 bg-black/50"
        aria-label="Close sheet"
        onClick={onClose}
      />
      <div className="relative z-10 max-h-[85vh] overflow-y-auto rounded-t-2xl border border-[var(--color-border)] bg-[var(--color-surface-1)] p-4 shadow-xl">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-[var(--color-text)]">{title}</h2>
          <Button variant="ghost" className="min-h-10 min-w-10 px-2" onClick={onClose}>
            Close
          </Button>
        </div>
        <div className="space-y-3">{children}</div>
        {footer ? <div className="mt-4 border-t border-[var(--color-border)] pt-4">{footer}</div> : null}
      </div>
    </div>
  );
}
