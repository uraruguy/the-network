"use client";
import { useCallback, useState } from "react";

/** Matches the row's leaving transition in people.css. */
const FOLD_MS = 200;
const NONE: ReadonlySet<string> = new Set();

/** Rows leave the screen before they leave the data: `fold(ids, then)` marks them, waits for the transition, runs `then`. */
export function useFold() {
  const [leaving, setLeaving] = useState(NONE);
  const fold = useCallback(<T,>(ids: readonly string[], then: () => T) => {
    setLeaving(new Set(ids));
    return new Promise<T>((resolve) =>
      setTimeout(() => {
        resolve(then());
        setLeaving(NONE);
      }, FOLD_MS),
    );
  }, []);
  return { leaving, fold };
}
