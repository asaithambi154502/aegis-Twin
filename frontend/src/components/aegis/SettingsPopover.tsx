import { Settings2 } from "lucide-react";
import type { ReactNode } from "react";

type SettingsPopoverProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  children: ReactNode;
  description?: string;
};

export function SettingsPopover({ open, onOpenChange, title = "Panel settings", children, description }: SettingsPopoverProps) {
  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => onOpenChange(!open)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={`Open ${title}`}
        className="flex h-9 w-9 items-center justify-center rounded-md border border-border bg-card text-muted-foreground transition-colors hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
      >
        <Settings2 className="h-4 w-4" />
      </button>
      {open && (
        <div role="dialog" aria-label={title} className="absolute right-0 top-12 z-30 w-64 rounded-2xl border border-emerald-200 bg-white p-4 shadow-xl">
          <p className="text-[9px] font-black uppercase tracking-[0.18em] text-emerald-700">{title}</p>
          {description && <p className="mt-2 text-[10px] leading-relaxed text-slate-500">{description}</p>}
          <div className="mt-3 space-y-3 text-[10px]">{children}</div>
        </div>
      )}
    </div>
  );
}
