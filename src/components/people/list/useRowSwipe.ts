"use client";
import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";

export const SWIPE_WIDTH = 152;
/** Travel before a gesture counts as a swipe; mostly vertical ones are left to scrolling. */
const SLOP = 10;
/** Held this long without moving is a long press (the context menu), not a swipe. */
const HOLD_MS = 500;

type Drag = { id: string; row: HTMLElement; x: number; y: number; at: number; from: number; dx: number; on: boolean };

function slide(row: HTMLElement, x: number, settle: boolean) {
  row.style.transition = settle ? "transform var(--spring-snappy-dur) var(--spring-snappy)" : "none";
  row.style.transform = x ? `translateX(${x}px)` : "";
}

/**
 * Touch: swipe a row left to reveal the actions behind it, one row at a time. Rows are
 * `touch-action: pan-y`, so the browser keeps vertical scrolling (it cancels the pointer) and only
 * sideways moves arrive here; the row follows the finger with a transform, without rendering.
 * The same actions are in the row's context menu.
 */
export function useRowSwipe(enabled: boolean) {
  /** The row whose actions are mounted (while it is dragged or open). */
  const [openId, setOpenId] = useState<string | null>(null);
  const drag = useRef<Drag | null>(null);
  const open = useRef<HTMLElement | null>(null);
  /** The touch that put a row back: its click shouldn't open what it landed on. */
  const dismissed = useRef<Event | null>(null);

  const { handlers, close } = useMemo(() => {
    const close = () => {
      if (open.current) slide(open.current, 0, true);
      open.current = null;
      setOpenId(null);
    };
    const settle = (e: PointerEvent) => {
      const d = drag.current;
      drag.current = null;
      if (!d?.on) return;
      const reveal = e.type === "pointerup" && d.dx < (d.from ? -SWIPE_WIDTH * 0.75 : -SWIPE_WIDTH * 0.35);
      if (!reveal) return close();
      slide(d.row, -SWIPE_WIDTH, true);
    };
    return {
      close,
      handlers: {
        onPointerDown: (e: PointerEvent) => {
          if (dismissed.current !== e.nativeEvent) dismissed.current = null;
          const row = (e.target as HTMLElement).closest<HTMLElement>("[data-person-id]");
          if (!enabled || e.pointerType !== "touch" || !row) return;
          drag.current = { id: row.dataset.personId!, row, x: e.clientX, y: e.clientY, at: e.timeStamp, from: row === open.current ? -SWIPE_WIDTH : 0, dx: 0, on: false };
        },
        onPointerMove: (e: PointerEvent) => {
          const d = drag.current;
          if (!d) return;
          const x = e.clientX - d.x;
          if (!d.on) {
            if (Math.abs(x) < SLOP) return;
            if ((x > 0 && !d.from) || e.timeStamp - d.at > HOLD_MS || Math.abs(e.clientY - d.y) > Math.abs(x)) return void (drag.current = null);
            d.on = true;
            open.current = d.row;
            setOpenId(d.id);
          }
          // Past the actions it follows at a quarter of the finger.
          d.dx = Math.min(0, d.from + x);
          slide(d.row, d.dx < -SWIPE_WIDTH ? -SWIPE_WIDTH + (d.dx + SWIPE_WIDTH) / 4 : d.dx, false);
        },
        onPointerUp: settle,
        onPointerCancel: settle,
      },
    };
  }, [enabled]);

  // A touch anywhere else, or scrolling, puts the row back.
  useEffect(() => {
    if (!openId) return;
    const onDown = (e: Event) => {
      const at = e.target as HTMLElement;
      if (!open.current?.parentElement?.contains(at)) {
        if (open.current?.closest("ul")?.contains(at)) dismissed.current = e;
        close();
      }
    };
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("scroll", close, { passive: true });
    return () => {
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("scroll", close);
    };
  }, [openId, close]);

  return { openId, close, dismissed, handlers };
}
