"use client";
import { Suspense, useState, type ReactNode } from "react";
import { Mounted } from "@/lib/mounted";

/**
 * Mounts a (lazy) sheet the first time it opens, closed for one commit so it still slides in, and
 * keeps it for the exit animation and the next time. Closed sheets are most of a page's mount cost.
 */
export function WhenOpened({ open, children }: { open: boolean; children: (open: boolean) => ReactNode }) {
  const [used, setUsed] = useState(open);
  const [ready, setReady] = useState(false);
  if (open && !used) setUsed(true);
  if (!used) return null;
  return (
    <Suspense fallback={null}>
      {children(ready && open)}
      <Mounted onMount={() => setReady(true)} />
    </Suspense>
  );
}
