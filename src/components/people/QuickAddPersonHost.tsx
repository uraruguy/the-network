"use client";
/**
 * The app-wide quick-add: a tiny store, the `⌘N` / `N` shortcuts and the `?new=1` deep link,
 * mounted on every route by the app shell. The sheet itself (form, pickers) is its own chunk,
 * mounted (closed) when the browser is first idle so `⌘N` still opens it instantly.
 */
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { lazy, Suspense, useEffect, useState, useSyncExternalStore } from "react";
import { useOnIdle } from "@/lib/idle";
import type { Stage } from "@/lib/constants";
import { Mounted } from "@/lib/mounted";

const QuickAddPersonSheet = lazy(() => import("./QuickAddPersonSheet").then((m) => ({ default: m.QuickAddPersonSheet })));

/* ------------------------------------------------------------------ */
/*  Global store: one quick-add sheet for the whole app                */
/* ------------------------------------------------------------------ */

type Preset = { name?: string; stage?: Stage; listIds?: string[] };
const NO_LISTS: string[] = [];

let state = { open: false, name: "", stage: "network" as Stage, listIds: NO_LISTS };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

/** Opens the app-wide quick-add sheet (mounted by `QuickAddPersonHost`). On To meet: someone to meet, on the list that's open. */
export function openQuickAdd({ name = "", ...preset }: Preset = {}) {
  const { pathname, search } = window.location;
  const list = pathname === "/to-meet" && new URLSearchParams(search).get("list");
  const { stage = pathname === "/to-meet" ? "to_meet" : "network", listIds = list ? [list] : NO_LISTS } = preset;
  state = { open: true, name, stage, listIds };
  emit();
}

function closeQuickAdd() {
  state = { ...state, open: false };
  emit();
}

const useQuickAddState = () => useSyncExternalStore(subscribe, () => state, () => state);
const isTyping = (el: EventTarget | null) => {
  const t = el as HTMLElement | null;
  return !!t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || !!t.closest?.("[contenteditable=true],[role=dialog],[role=menu],[role=listbox]"));
};

/**
 * Mount once inside the app shell: the quick-add sheet, the `⌘N` / `N` shortcuts and the
 * `?new=1` deep link (PWA shortcut "Add person").
 */
export function QuickAddPersonHost() {
  return (
    <Suspense fallback={null}>
      <Host />
    </Suspense>
  );
}

function Host() {
  const s = useQuickAddState();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  // Mounted (closed) once the browser is idle, or right away when something opens it first
  // (`?new=1`, an early ⌘N); it opens once it has mounted closed, so it still slides in.
  const [sheet, setSheet] = useState(false);
  const [ready, setReady] = useState(false);
  if (s.open && !sheet) setSheet(true);

  useOnIdle(() => setSheet(true));

  // Pages that give ⌘N its own meaning (person and note pages: a new note) handle it in the
  // capture phase and preventDefault; handled events are skipped here, so one press = one action.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.repeat || e.altKey || e.shiftKey) return;
      const cmdN = (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "n";
      const bareN = !e.metaKey && !e.ctrlKey && e.key.toLowerCase() === "n" && !isTyping(e.target) && !isTyping(document.activeElement);
      if (!cmdN && !bareN) return;
      e.preventDefault();
      if (!state.open) openQuickAdd();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const deepLink = params.get("new") === "1";
  useEffect(() => {
    if (!deepLink) return;
    if (!state.open) openQuickAdd();
    const next = new URLSearchParams(params);
    next.delete("new");
    const search = next.toString();
    router.replace(search ? `${pathname}?${search}` : pathname, { scroll: false });
  }, [deepLink, params, pathname, router]);

  if (!sheet) return null;
  return (
    <Suspense fallback={null}>
      <QuickAddPersonSheet open={ready && s.open} onOpenChange={(o) => (o ? openQuickAdd() : closeQuickAdd())} name={s.name} stage={s.stage} listIds={s.listIds} />
      <Mounted onMount={() => setReady(true)} />
    </Suspense>
  );
}
