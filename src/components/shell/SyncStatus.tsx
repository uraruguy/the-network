"use client";
import { useMutationState, useQueryClient, type Query } from "@tanstack/react-query";
import { CloudOff, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { ApiError } from "@/lib/api";
import { useOnline } from "@/lib/offline/useLoad";
import { cn } from "@/lib/utils";

/** In-flight writes normally finish in a blink; only mention them if they linger this long. */
const SLOW_SYNC_MS = 1500;

export type SyncState = {
  online: boolean;
  /** Mutations waiting for the network (offline, or not yet resumed). */
  waiting: number;
  /** Mutations currently in flight. */
  syncing: number;
  /** "Offline" / "3 changes waiting to sync" / "Syncing 1 change…" / null when all is well. */
  message: string | null;
};

const changes = (n: number) => `${n} change${n === 1 ? "" : "s"}`;

/** Connectivity (TanStack onlineManager) × pending mutations → one status line. */
export function useSyncState(): SyncState {
  const online = useOnline();
  const paused = useMutationState({ filters: { status: "pending", predicate: (m) => m.meta?.sync !== false }, select: (m) => m.state.isPaused });
  const waiting = paused.filter(Boolean).length;
  const syncing = paused.length - waiting;
  const slow = useLingering(syncing > 0, SLOW_SYNC_MS);

  let message: string | null = null;
  if (!online) message = waiting + syncing > 0 ? `Offline · ${changes(waiting + syncing)} waiting to sync` : "Offline";
  else if (waiting > 0) message = `${changes(waiting)} waiting to sync`;
  else if (slow) message = `Syncing ${changes(syncing)}…`;
  return { online, waiting, syncing, message };
}

/** In use on screen (a closed sheet keeps its query, switched off), and its last load failed (a 4xx is an answer, not a failure). */
const isStale = (q: Query) => q.state.status === "error" && q.isActive() && !(q.state.error instanceof ApiError && q.state.error.status < 500);

function useStale() {
  const cache = useQueryClient().getQueryCache();
  return useSyncExternalStore(useCallback((cb) => cache.subscribe(cb), [cache]), () => cache.getAll().some(isStale), () => false);
}

/** True once `flag` has stayed true for `ms`. */
function useLingering(flag: boolean, ms: number) {
  const [lingering, setLingering] = useState(false);
  useEffect(() => {
    if (!flag) return;
    const t = setTimeout(() => setLingering(true), ms);
    return () => {
      clearTimeout(t);
      setLingering(false);
    };
  }, [flag, ms]);
  return flag && lingering;
}

/**
 * Sync/connectivity status.
 * - `inline` (sidebar footer): always visible — a dot plus "Synced", "Couldn’t refresh" or the current message.
 * - `floating` (phones): a small glass capsule under the status bar, shown only when there is
 *   something to say (offline, unsynced changes, a slow sync).
 */
export function SyncStatus({ variant = "inline", className }: { variant?: "inline" | "floating"; className?: string }) {
  const { online, waiting, message } = useSyncState();
  const stale = useStale();
  // The floating capsule fades out with its last message and icon (then hidden from AT).
  const [last, setLast] = useState({ message, online });
  if (message && (message !== last.message || online !== last.online)) setLast({ message, online });

  if (variant === "inline") {
    return (
      <div role="status" className={cn("flex min-h-6 items-center gap-2 text-caption text-fg-3", className)}>
        <span
          aria-hidden
          className={cn(
            "size-2 shrink-0 rounded-full transition-colors duration-300",
            !online || (stale && !message) ? "bg-warm-dormant" : waiting > 0 || message ? "bg-accent" : "bg-success",
          )}
        />
        <span className="truncate">{message ?? (stale ? "Couldn’t refresh" : "Synced")}</span>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      data-visible={message ? "" : undefined}
      className={cn("sync-pill pointer-events-none fixed inset-x-0 z-[var(--z-toast)] flex justify-center", className)}
    >
      <span
        aria-hidden={message ? undefined : true}
        className="glass-thick specular elevation-e3 inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-footnote font-medium text-fg-2"
      >
        {/* The capsule stays mounted (it fades); the icon spins only while it's shown. */}
        {last.message && (!last.online ? <CloudOff size={14} aria-hidden /> : <RefreshCw size={13} aria-hidden className={cn(message && "animate-spin [animation-duration:2s]")} />)}
        {last.message ?? ""}
      </span>
    </div>
  );
}
