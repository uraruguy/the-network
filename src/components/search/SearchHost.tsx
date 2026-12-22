"use client";
import { lazy, Suspense, useEffect, useState } from "react";
import { Mounted } from "@/lib/mounted";
import { openSearch, registerSearch } from "./open-search";

const SearchPalette = lazy(() => import("./SearchPalette").then((m) => ({ default: m.SearchPalette })));

/** The app-wide ⌘K shortcut and the search palette behind it (its chunk loads on first use). */
export function SearchHost() {
  const [open, setOpen] = useState(false);
  const [wanted, setWanted] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const unregister = registerSearch(() => {
      setWanted(true);
      setOpen(true);
    });
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.shiftKey || e.altKey || e.key.toLowerCase() !== "k" || e.defaultPrevented) return;
      e.preventDefault();
      openSearch();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      unregister();
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  if (!wanted) return null;
  return (
    <Suspense fallback={null}>
      <SearchPalette open={ready && open} onOpenChange={setOpen} />
      <Mounted onMount={() => setReady(true)} />
    </Suspense>
  );
}
