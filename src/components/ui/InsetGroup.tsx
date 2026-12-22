import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type InsetGroupProps = {
  /** Section header above the card. */
  header?: ReactNode;
  /** Explanatory text below the card. */
  footer?: ReactNode;
  /** Right-aligned header action (e.g. "Edit"). */
  headerAction?: ReactNode;
  children: ReactNode;
  className?: string;
};

/** Heading of a group, for cards that aren't an `InsetGroup` (a reorderable list, chips). */
export function GroupHeader({ id, children, action }: { id?: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex min-h-5 items-center justify-between gap-3 px-4">
      {children && (
        <h3 id={id} className="min-w-0 text-subhead font-semibold text-fg-2">
          {children}
        </h3>
      )}
      {action && <div className="shrink-0 text-subhead">{action}</div>}
    </div>
  );
}

/** Small print under a group. */
export function GroupFooter({ children }: { children: ReactNode }) {
  return <p className="px-4 text-footnote text-pretty text-fg-3">{children}</p>;
}

/**
 * Inset grouped section: a rounded surface holding `ListRow`s separated by hairlines
 * that start at the label (not under the icon).
 */
export function InsetGroup({ header, footer, headerAction, children, className }: InsetGroupProps) {
  return (
    <section className={cn("space-y-2", className)}>
      {(header || headerAction) && <GroupHeader action={headerAction}>{header}</GroupHeader>}
      <div className="surface overflow-hidden rounded-lg">{children}</div>
      {footer && <GroupFooter>{footer}</GroupFooter>}
    </section>
  );
}
