"use client";
import { ChevronDown, X } from "lucide-react";
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export type FilterPillProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> & {
  label: ReactNode;
  /** Holds a selection: tinted. */
  active?: boolean;
  /** Shows a trailing × while active; pressing it calls this instead of opening the picker. */
  onClear?: () => void;
  clearLabel?: string;
};

/**
 * Filter pill: 32px tall (44px hit area), neutral when idle, tinted when it holds a selection.
 * The main button is the popover trigger (ref + props are forwarded to it); the clear button sits
 * beside it inside the same capsule.
 */
export const FilterPill = forwardRef<HTMLButtonElement, FilterPillProps>(function FilterPill(
  { label, active, onClear, clearLabel = "Clear filter", className, type = "button", ...rest },
  ref,
) {
  const clearable = active && onClear;
  // Same tree whether or not × shows: the trigger must not remount while its popover is open.
  return (
    <span className={cn("filter-pill", active ? "bg-accent-soft text-accent-text" : "bg-fill-1 text-fg-2 has-[[data-popup-open]]:bg-fill-2 [@media(hover:hover)]:hover:bg-fill-2")}>
      <button
        ref={ref}
        type={type}
        className={cn("hit-44 inline-flex h-8 items-center gap-1 rounded-full pl-3 outline-offset-2", clearable ? "pr-1" : "pr-2.5", className)}
        {...rest}
      >
        <span className="max-w-[40vw] truncate sm:max-w-[220px]">{label}</span>
        {!clearable && <ChevronDown size={14} strokeWidth={2.4} className="shrink-0 opacity-60" aria-hidden />}
      </button>
      {clearable && (
        <button
          type="button"
          aria-label={clearLabel}
          onClick={onClear}
          // Vertical-only hit extension so it never steals presses from the label beside it.
          className="filter-pop relative grid h-8 w-7 shrink-0 place-items-center rounded-full pr-1 outline-offset-2 before:absolute before:inset-x-0 before:top-1/2 before:h-11 before:-translate-y-1/2"
        >
          <X size={14} strokeWidth={2.6} aria-hidden />
        </button>
      )}
    </span>
  );
});
