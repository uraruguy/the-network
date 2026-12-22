import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** A section of Home: title (+ count), optional trailing action, then content. */
export function Section({
  id,
  title,
  count,
  action,
  children,
  className,
}: {
  id: string;
  title: ReactNode;
  count?: number;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section aria-labelledby={`${id}-title`} id={id} className={cn("scroll-mt-24", className)}>
      <div className="mb-2.5 flex items-center justify-between gap-3 px-1">
        <h2 id={`${id}-title`} className="flex items-baseline gap-2 text-title3 text-fg">
          {title}
          {!!count && <span className="text-subhead font-medium text-fg-3 tabular-nums">{count}</span>}
        </h2>
        {action && <div className="shrink-0 text-subhead">{action}</div>}
      </div>
      {children}
    </section>
  );
}
