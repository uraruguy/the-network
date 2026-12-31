"use client";
import { onlineManager, type UseQueryResult } from "@tanstack/react-query";
import { useState, useSyncExternalStore } from "react";
import { ApiError } from "@/lib/api";
import { useCacheReady } from "./useCacheReady";

type Query = Pick<UseQueryResult, "data" | "error" | "errorUpdateCount" | "isPaused" | "isFetching"> & { refetch: () => unknown };

const subscribeOnline = (cb: () => void) => onlineManager.subscribe(cb);
export const useOnline = () => useSyncExternalStore(subscribeOnline, () => onlineManager.isOnline(), () => true);

export type LoadState = "ready" | "loading" | "failed" | "missing";

const isMissing = (e: unknown) => e instanceof ApiError && e.code === "not_found";

/**
 * Where a screen's queries stand together. Data on hand counts as ready even when refreshing it
 * failed. A paused query has failed too: it tried, there is no connection, and it goes on only once
 * there is one. "missing" is the server saying that the thing doesn't exist.
 */
export function loadState(queries: readonly Pick<Query, "data" | "error" | "isPaused">[]): LoadState {
  const waiting = queries.filter((q) => q.data === undefined);
  if (!waiting.length) return "ready";
  if (waiting.some((q) => isMissing(q.error))) return "missing";
  return waiting.some((q) => q.error || q.isPaused) ? "failed" : "loading";
}

export type Load = { ready: boolean; failed: boolean; missing: boolean; error: unknown; retrying: boolean; retry: () => void };

/**
 * Ready, failed or (neither) still loading, for the queries a screen can't do without. An empty
 * state may only show when `ready`; `<LoadError load={load} />` shows a failure. That stays up while
 * it is retried, so the screen doesn't flip back to placeholders.
 */
export function useLoad(...queries: Query[]): Load {
  const cacheReady = useCacheReady();
  const waiting = queries.filter((q) => q.data === undefined);
  const now = cacheReady ? loadState(queries) : "loading";
  const [last, setLast] = useState(now);
  if (now !== "loading" && now !== last) setLast(now);
  // A retry clears the query's error; the notice goes on saying why.
  const failure = waiting.find((q) => q.error)?.error;
  const [lastError, setLastError] = useState(failure);
  if (failure && failure !== lastError) setLastError(failure);
  const retried = now === "loading" && last !== "ready" && waiting.some((q) => q.errorUpdateCount > 0);
  const state = retried ? last : now;
  return {
    ready: state === "ready",
    failed: state === "failed",
    missing: state === "missing",
    error: failure ?? (retried ? lastError : undefined),
    retrying: waiting.some((q) => q.isFetching),
    retry: () => waiting.forEach((q) => void q.refetch()),
  };
}
