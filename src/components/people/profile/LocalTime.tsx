"use client";
import type { CSSProperties, ReactNode } from "react";
import { useNow } from "@/lib/clock";
import { localTimeIn } from "@/lib/format";
import type { IndexLocation } from "@/lib/queries/types";
import { offsetDiffMinutes, offsetLabel } from "../contact";
import { skyAt } from "./sun";

/** What time it is for them, and where the sun stands. The only part of the hero that ticks. */
export function LocalTime({ location: l, children }: { location: IndexLocation; children: ReactNode }) {
  const now = useNow();
  const time = localTimeIn(l.timezone, now);
  if (!time) return children;
  return (
    <div className="flex items-center gap-3 lg:gap-5">
      <SunArc {...skyAt(l.lat, l.lng, now)} />
      <div className="min-w-0">
        {children}
        <p className="text-footnote text-fg-3 tabular-nums lg:text-subhead" suppressHydrationWarning>
          <span className="sr-only">Local time </span>
          <span className="font-medium text-fg-2">{time}</span> · {offsetLabel(offsetDiffMinutes(l.timezone, now)) ?? "same time"}
        </p>
      </div>
    </div>
  );
}

function SunArc({ day, progress }: { day: boolean; progress: number }) {
  return (
    <span aria-hidden className="sun-arc w-14 shrink-0 lg:w-24" data-day={day ? "" : undefined} style={{ "--p": progress } as CSSProperties}>
      <svg viewBox="0 0 64 36">
        <path className="sun-track" d="M8 32a24 24 0 0 1 48 0" />
        <path className="sun-trail" d="M8 32a24 24 0 0 1 48 0" pathLength={1} />
        <path className="sun-track" d="M2 32h60" />
      </svg>
      <svg viewBox="0 0 64 36" className="sun-body">
        <circle className="sun-glow" cx="8" cy="32" r="8" />
        <circle cx="8" cy="32" r="4.5" />
      </svg>
    </span>
  );
}
