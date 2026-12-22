"use client";
import { addDays, addMonths, addWeeks, startOfWeek } from "date-fns";
import { CalendarDays, Check, Clock, Pencil, Repeat, Trash2 } from "lucide-react";
import { lazy, useEffect, useRef, useState, type CSSProperties } from "react";
import { dueLabel, fromDueAt, nextOccurrence, repeatLabel, toDueAt } from "@/components/followups/recurrence";
import { ContextMenu } from "@/components/ui/ContextMenu";
import { toISODate, WEEK_STARTS_ON } from "@/components/ui/date/presets";
import { IconButton } from "@/components/ui/IconButton";
import type { MenuItem } from "@/components/ui/Menu";
import { ResponsivePopover } from "@/components/ui/ResponsivePopover";
import { toast } from "@/components/ui/Toast";
import { formatDate, formatShortDate } from "@/lib/format";
import { useReminderWrites, type DoneNote, type ReminderSnapshot } from "@/lib/queries/reminders";
import type { PersonDetailApi } from "@/lib/queries/types";
import { cn } from "@/lib/utils";
import { firstName } from "../first-name";
import { WhenOpened } from "@/components/ui/WhenOpened";
import { DeferredMenu } from "./deferred";
import { useToday } from "./useToday";

const FollowUpSheet = lazy(() => import("@/components/followups/FollowUpSheet").then((m) => ({ default: m.FollowUpSheet })));
const DoneSheet = lazy(() => import("@/components/followups/DoneSheet").then((m) => ({ default: m.DoneSheet })));
const Calendar = lazy(() => import("@/components/ui/date/Calendar").then((m) => ({ default: m.Calendar })));

type Reminder = PersonDetailApi["reminders"][number];

const TONE = {
  overdue: { text: "text-danger", ring: "var(--danger)" },
  today: { text: "text-accent-text", ring: "var(--accent)" },
  soon: { text: "text-fg-2", ring: undefined },
  later: { text: "text-fg-3", ring: undefined },
} as const;

/** Time the check gets to pop before the write (and its optimistic removal) folds the row away. */
const POP_MS = 420;

const snapshot = (r: Reminder): ReminderSnapshot => ({
  id: r.id,
  personId: r.personId,
  noteId: r.noteId,
  dueAt: new Date(r.dueAt).toISOString(),
  message: r.message,
  recurrence: r.recurrence,
  recurrenceDays: r.recurrenceDays,
});

/**
 * One follow-up: tap the circle to mark it done (a sheet takes an optional note on what you sent or
 * said), the text to edit, the clock to snooze. Long-press / right-click for Edit · Done · Delete.
 */
export function ReminderRow({ r, personName }: { r: Reminder; personName: string }) {
  const today = useToday();
  const writes = useReminderWrites();
  const [sheet, setSheet] = useState<"done" | "edit" | "snooze" | null>(null);
  const [done, setDone] = useState(false);
  // A completion still popping when the row unmounts (navigation) is sent right away.
  const pending = useRef<{ timer: ReturnType<typeof setTimeout>; send: () => void } | null>(null);
  useEffect(
    () => () => {
      if (!pending.current) return;
      clearTimeout(pending.current.timer);
      pending.current.send();
    },
    [],
  );

  const due = dueLabel(r.dueAt, today);
  const tone = TONE[due.tone];
  const repeat = repeatLabel(r.recurrence, r.recurrenceDays);
  const title = r.message || `Check in with ${firstName(personName)}`;
  const next = repeat ? nextOccurrence(new Date(today), r.recurrence, r.recurrenceDays) : null;
  const checked = done || sheet === "done";
  const toggle = (which: NonNullable<typeof sheet>) => (open: boolean) => setSheet((s) => (open ? which : s === which ? null : s));

  const finish = (note: DoneNote | null) => {
    if (done) return;
    setDone(true);
    const snap = snapshot(r);
    const send = () => {
      pending.current = null;
      const receipt = writes.done(snap, note);
      toast.undo(next ? `Done · next ${formatDate(next)}` : "Follow-up done", () => writes.undoDone(snap, receipt), note ? { description: "Note saved" } : undefined);
    };
    pending.current = { timer: setTimeout(send, POP_MS), send };
  };

  /** Keeps the follow-up's time of day. */
  const snoozeTo = (day: Date) => {
    const snap = snapshot(r);
    writes.reschedule(snap, toDueAt(toISODate(day), fromDueAt(r.dueAt).time));
    toast.undo(`Snoozed to ${formatShortDate(day)}`, () => writes.reschedule(snap, snap.dueAt as string));
  };

  const remove = () => {
    const snap = snapshot(r);
    writes.remove(snap);
    toast.undo("Follow-up deleted", () => writes.restore(snap));
  };

  const snoozeItems: MenuItem[] = [
    { label: "Tomorrow", icon: <Clock />, onSelect: () => snoozeTo(addDays(today, 1)) },
    { label: "Next week", icon: <CalendarDays />, onSelect: () => snoozeTo(addWeeks(startOfWeek(today, { weekStartsOn: WEEK_STARTS_ON }), 1)) },
    { label: "Next month", icon: <CalendarDays />, onSelect: () => snoozeTo(addMonths(today, 1)) },
    "separator",
    { label: "Pick a date…", icon: <CalendarDays />, onSelect: () => setTimeout(() => setSheet("snooze"), 0) },
  ];

  return (
    <>
      <ContextMenu
        title={title}
        items={[
          { label: "Edit", icon: <Pencil />, onSelect: () => setSheet("edit") },
          { label: "Mark as done", icon: <Check />, onSelect: () => setSheet("done") },
          "separator",
          { label: "Delete", icon: <Trash2 />, destructive: true, onSelect: remove },
        ]}
      >
        <div className="relative flex min-h-[60px] items-center gap-0.5 pr-2 pl-2">
          <button
            type="button"
            onClick={() => setSheet("done")}
            aria-label={`Mark “${title}” as done`}
            aria-pressed={checked}
            disabled={done}
            className="grid size-11 shrink-0 place-items-center rounded-full"
          >
            <span className="tick" data-on={checked ? "" : undefined} data-done={done ? "" : undefined} style={{ "--tick": tone.ring } as CSSProperties}>
              <svg viewBox="0 0 24 24" width={15} height={15} fill="none" stroke="currentColor" strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M5 12.5 10 17.5 19.5 7" pathLength={1} />
              </svg>
            </span>
          </button>
          <button type="button" onClick={() => setSheet("edit")} className="min-w-0 flex-1 rounded-xs py-2.5 text-left" aria-label={`Edit follow-up: ${title}, ${due.text}`}>
            <span className={cn("line-clamp-2 text-body text-fg transition-opacity duration-300", done && "opacity-40")}>{title}</span>
            <span className="mt-0.5 flex min-w-0 items-center gap-1.5 text-footnote">
              <span className={cn("shrink-0 font-medium", tone.text)}>{due.text}</span>
              {repeat && (
                <span className="flex min-w-0 items-center gap-1 text-fg-3">
                  <Repeat size={11} strokeWidth={2.4} aria-hidden />
                  <span className="truncate">{repeat}</span>
                </span>
              )}
            </span>
          </button>
          <DeferredMenu title="Snooze until" items={snoozeItems} trigger={<IconButton label="Snooze" variant="plain" icon={<Clock strokeWidth={2.2} />} disabled={checked} />} />
          <WhenOpened open={sheet === "snooze"}>
            {(open) => (
              <ResponsivePopover
                title="Snooze until"
                open={open}
                onOpenChange={toggle("snooze")}
                align="end"
                className="w-[340px] p-3"
                trigger={<button type="button" tabIndex={-1} aria-hidden className="pointer-events-none absolute top-1/2 right-4 size-px opacity-0" />}
              >
                {(close) => (
                  <Calendar
                    value={null}
                    min={new Date(today)}
                    onChange={(d) => {
                      close();
                      snoozeTo(d);
                    }}
                  />
                )}
              </ResponsivePopover>
            )}
          </WhenOpened>
        </div>
      </ContextMenu>
      <WhenOpened open={sheet === "edit"}>{(open) => <FollowUpSheet open={open} onOpenChange={toggle("edit")} personId={r.personId} personName={personName} reminderId={r.id} />}</WhenOpened>
      <WhenOpened open={sheet === "done"}>
        {(open) => (
          <DoneSheet
            open={open}
            onOpenChange={toggle("done")}
            title={title}
            subtitle={due.text}
            personName={personName}
            repeat={repeat && next ? `${repeat} · next ${formatShortDate(next, today)}` : null}
            onConfirm={finish}
          />
        )}
      </WhenOpened>
    </>
  );
}
