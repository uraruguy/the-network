import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Keyboard key hint; hidden on touch devices. `decorative` hides it from screen readers. */
export function Kbd({ children, className, decorative }: { children: ReactNode; className?: string; decorative?: boolean }) {
  return (
    <kbd
      aria-hidden={decorative || undefined}
      className={cn(
        "inline-grid h-5 min-w-5 place-items-center rounded-xs border-[0.5px] border-hairline-strong bg-fill-1 px-1 font-sans text-caption2 font-semibold text-fg-3 pointer-coarse:hidden",
        className,
      )}
    >
      {children}
    </kbd>
  );
}
