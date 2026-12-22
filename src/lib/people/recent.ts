"use client";
/**
 * People whose profile you opened last (this device), for the shortcuts on Home. Ids only, in
 * localStorage; sign-out clears them (lib/auth/signout.ts).
 */
import { useEffect, useSyncExternalStore } from "react";

const KEY = "network:recent-people";
const MAX = 12;
const NONE: readonly string[] = [];

let ids: readonly string[] | null = null;
const listeners = new Set<() => void>();

export function recentIds(): readonly string[] {
  if (!ids) {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
      ids = Array.isArray(saved) ? saved.filter((v) => typeof v === "string") : NONE;
    } catch {
      ids = NONE;
    }
  }
  return ids;
}

function save(next: readonly string[]) {
  ids = next;
  try {
    if (next.length) localStorage.setItem(KEY, JSON.stringify(next));
    else localStorage.removeItem(KEY);
  } catch {}
  listeners.forEach((l) => l());
}

export const recordVisit = (id: string) => save([id, ...recentIds().filter((x) => x !== id)].slice(0, MAX));
export const clearRecentPeople = () => save(NONE);

/** Remembers that this person's profile was opened (call from the profile page). */
export function useRecordVisit(id: string) {
  useEffect(() => recordVisit(id), [id]);
}

export const useRecentIds = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    recentIds,
    () => NONE,
  );

/** The people behind the shortcuts: opened last first, topped up with whoever you were last in touch with or added. */
export function recentPeople<T extends { id: string; lastInteractionAt: string | Date | null; createdAt: string | Date }>(people: readonly T[], opened: readonly string[], limit: number): T[] {
  const byId = new Map(people.map((p) => [p.id, p]));
  const first = opened.flatMap((id) => byId.get(id) ?? []).slice(0, limit);
  if (first.length === limit) return first;
  const taken = new Set(first.map((p) => p.id));
  const touched = (p: T) => new Date(p.lastInteractionAt ?? p.createdAt).getTime();
  const rest = people.filter((p) => !taken.has(p.id)).map((p) => ({ p, t: touched(p) }));
  rest.sort((a, b) => b.t - a.t);
  return [...first, ...rest.slice(0, limit - first.length).map((r) => r.p)];
}
