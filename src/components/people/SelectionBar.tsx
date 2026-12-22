"use client";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import { GlassButton } from "@/components/glass/GlassButton";
import { IconButton } from "@/components/ui/IconButton";

/**
 * Select mode's bar: takes the tab bar's place while selecting (shell.css hides the tab bar under
 * `:root[data-selecting]`), centred at the bottom on desktop. Leave, count, all / none, one action.
 */
export function SelectionBar({
  count,
  label,
  allSelected,
  onAll,
  onNone,
  actionLabel,
  actionIcon,
  variant = "danger",
  onAction,
  onCancel,
}: {
  count: number;
  /** What's being selected ("people"), for the bar's accessible name. */
  label: string;
  allSelected: boolean;
  onAll: () => void;
  onNone: () => void;
  actionLabel: string;
  actionIcon?: ReactNode;
  variant?: "danger" | "primary";
  onAction: () => void;
  onCancel: () => void;
}) {
  return (
    <div role="toolbar" aria-label={`Selected ${label}`} className="selection-bar pointer-events-none fixed inset-x-0 bottom-0 z-[var(--z-chrome)] px-4 lg:bottom-6 lg:left-[var(--sidebar-w)]">
      <div className="glass-thick specular pointer-events-auto mx-auto flex h-[62px] max-w-[440px] items-center gap-1 rounded-full p-2">
        <IconButton variant="plain" size="lg" label="Stop selecting" icon={<X strokeWidth={2.2} />} onClick={onCancel} />
        <span className="min-w-0 flex-1 truncate text-subhead font-medium text-fg tabular-nums" aria-live="polite">
          {count === 0 ? `Select ${label}` : `${count.toLocaleString("en")} selected`}
        </span>
        <GlassButton variant="ghost" onClick={allSelected ? onNone : onAll} className="px-3.5">
          {allSelected ? "None" : "All"}
        </GlassButton>
        <GlassButton variant={variant} onClick={onAction} disabled={count === 0}>
          {actionIcon}
          {actionLabel}
        </GlassButton>
      </div>
    </div>
  );
}
