"use client";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Content that springs open to its own height and follows it as it changes (CSS transition, interruptible). */
export function Fold({ open, onClosed, className, children }: { open: boolean; onClosed?: () => void; className?: string; children: ReactNode }) {
  const inner = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(0);
  useLayoutEffect(() => {
    const el = inner.current!;
    const ro = new ResizeObserver(() => setHeight(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div
      className={cn("composer-fold", className)}
      style={{ height: open ? height : 0 }}
      onTransitionEnd={(e) => !open && e.target === e.currentTarget && e.propertyName === "height" && onClosed?.()}
    >
      <div ref={inner}>{children}</div>
    </div>
  );
}
