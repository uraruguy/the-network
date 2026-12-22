"use client";
import { useMemo, useRef, useState, type PointerEvent } from "react";
import type { PeopleRow } from "@/lib/filters/people-filters";
import { indexLetter } from "@/lib/filters/sort";
import { cn } from "@/lib/utils";

const LETTERS = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ", "#"];

/** A–Z scrubber along the right edge (phones, name sort). */
export function AlphaIndex({ rows, onJump }: { rows: readonly PeopleRow[]; onJump: (index: number) => void }) {
  const firstIndex = useMemo(() => {
    const m = new Map<string, number>();
    rows.forEach((p, i) => {
      const l = indexLetter(p.displayName);
      if (!m.has(l)) m.set(l, i);
    });
    return m;
  }, [rows]);
  const [active, setActive] = useState<string | null>(null);

  const jumpAt = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const i = Math.min(LETTERS.length - 1, Math.max(0, Math.floor(((e.clientY - box.top) / box.height) * LETTERS.length)));
    const letter = LETTERS[i]!;
    if (letter === last.current) return;
    last.current = letter;
    setActive(letter);
    // Letters without people jump to the next one that has some.
    const target = LETTERS.slice(i).find((l) => firstIndex.has(l)) ?? LETTERS.slice(0, i).findLast((l) => firstIndex.has(l));
    if (target) onJump(firstIndex.get(target)!);
  };
  const last = useRef<string | null>(null);
  const end = () => {
    last.current = null;
    setActive(null);
  };

  return (
    <>
      <div
        aria-hidden
        className="fixed top-1/2 right-0 z-20 flex -translate-y-1/2 touch-none flex-col items-center py-1 select-none lg:hidden"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          jumpAt(e);
        }}
        onPointerMove={(e) => e.buttons > 0 && jumpAt(e)}
        onPointerUp={end}
        onPointerCancel={end}
      >
        {LETTERS.map((l) => (
          <span
            key={l}
            className={cn("grid h-3.5 w-5 place-items-center text-caption2 font-semibold transition-transform duration-150", firstIndex.has(l) ? "text-accent-text" : "text-fg-4", l === active && "-translate-x-1.5 scale-150")}
          >
            {l}
          </span>
        ))}
      </div>
      {active && (
        <div aria-hidden className="alpha-bubble glass-thick pointer-events-none fixed top-1/2 right-9 z-40 grid size-16 place-items-center rounded-full text-title1 text-fg lg:hidden">
          {active}
        </div>
      )}
    </>
  );
}
