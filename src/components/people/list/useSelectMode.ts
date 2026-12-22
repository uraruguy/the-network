"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

const NONE: ReadonlySet<string> = new Set();
const TYPING = "input, textarea, [contenteditable=true], [role=dialog], [role=alertdialog]";

/**
 * Select mode for a list of people: rows toggle (shift-click extends from the last one), ⌘A picks
 * everyone shown, Escape leaves. `ids` are the selectable rows in display order. While on, the
 * root carries `data-selecting` and the selection bar takes the tab bar's place.
 */
export function useSelectMode(ids: readonly string[]) {
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState(NONE);
  const anchor = useRef<number | null>(null);
  const shown = useRef(ids);
  useEffect(() => {
    shown.current = ids;
  }, [ids]);

  const actions = useMemo(
    () => ({
      start: () => setSelecting(true),
      exit: () => {
        setSelecting(false);
        setSelected(NONE);
        anchor.current = null;
      },
      toggle: (id: string, range = false) => {
        const rows = shown.current;
        const from = anchor.current;
        const index = rows.indexOf(id);
        anchor.current = index;
        setSelected((prev) => {
          const next = new Set(prev);
          const span = range && from !== null && index >= 0 ? rows.slice(Math.min(from, index), Math.max(from, index) + 1) : [id];
          for (const x of span) if (prev.has(id)) next.delete(x);
            else next.add(x);
          return next;
        });
      },
      all: () => setSelected(new Set(shown.current)),
      none: () => setSelected(NONE),
    }),
    [],
  );

  const { exit, all } = actions;
  const onKey = useCallback(
    (e: KeyboardEvent) => {
      if ((e.target as HTMLElement | null)?.closest(TYPING)) return;
      if (e.key === "Escape") exit();
      else if (e.key === "a" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        all();
      }
    },
    [exit, all],
  );
  useEffect(() => {
    if (!selecting) return;
    const root = document.documentElement;
    root.dataset.selecting = "";
    window.addEventListener("keydown", onKey);
    return () => {
      delete root.dataset.selecting;
      window.removeEventListener("keydown", onKey);
    };
  }, [selecting, onKey]);

  const allSelected = ids.length > 0 && selected.size >= ids.length && ids.every((id) => selected.has(id));
  return { selecting, selected, allSelected, ...actions };
}
