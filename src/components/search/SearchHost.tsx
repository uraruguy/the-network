"use client";
import { lazy, useEffect, useState } from "react";
import { WhenOpened } from "@/components/ui/WhenOpened";
import { openSearch, registerSearch } from "./open-search";

const SearchPalette = lazy(() => import("./SearchPalette").then((m) => ({ default: m.SearchPalette })));

/** The app-wide ⌘K shortcut and the search palette behind it (its chunk loads on first use). */
export function SearchHost() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const unregister = registerSearch(() => setOpen(true));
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

  return <WhenOpened open={open}>{(o) => <SearchPalette open={o} onOpenChange={setOpen} />}</WhenOpened>;
}
