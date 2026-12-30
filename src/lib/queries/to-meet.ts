"use client";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import { fromISODate, toISODate } from "@/components/ui/date/presets";
import { useNow } from "@/lib/clock";
import { planApproaches, type Approach } from "@/lib/lists/plan";
import { useQueryReady } from "@/lib/offline/useCacheReady";
import { keys } from "./keys";
import { useLists } from "./lists";
import { deleteNote } from "./notes";
import { patchCached, useEveryone, usePersonWrites } from "./people";
import { saveDoneNote, useReminders, useReminderWrites, type DoneNote, type ReminderWithPerson } from "./reminders";
import type { ListRow, PersonDetailApi, PersonIndexRow } from "./types";

export type PlannedPerson = Approach<PersonIndexRow, ListRow>;

const NONE: never[] = [];
const toDay = (d: string | Date) => toISODate(new Date(d));

/** Everyone to approach and when, as in the daily e-mail. */
export function useApproachPlan() {
  const everyone = useEveryone();
  const listsQuery = useLists();
  // The follow-ups behind "their date came": already cached by Home, and what "Approached" completes.
  const reminders = useReminders();
  const ready = [useQueryReady(everyone), useQueryReady(listsQuery), useQueryReady(reminders)].every(Boolean);
  const today = toDay(new Date(useNow()));
  const people = ready ? (everyone.data ?? NONE) : NONE;
  const lists = ready ? (listsQuery.data ?? NONE) : NONE;
  const plan = useMemo(() => planApproaches(people, lists, today, toDay), [people, lists, today]);
  return { plan, people, lists, today, ready };
}

type Who = Pick<PersonIndexRow, "id" | "meetReason">;

/** Remembers what a step clears from the cache, so its undo shows at once (offline, the server can't answer). */
function snapshot(qc: QueryClient, id: string): () => void {
  const row = qc.getQueryData<PersonIndexRow[]>(keys.peopleIndex())?.find((r) => r.id === id);
  const open = qc.getQueryData<PersonDetailApi>(keys.person(id))?.reminders;
  const lists = qc.getQueriesData<ReminderWithPerson[]>({ queryKey: ["reminders"] }).map(([key, list]) => [key, list?.filter((r) => r.personId === id) ?? []] as const);
  return () => {
    if (row) patchCached(qc, id, { lastInteractionAt: row.lastInteractionAt, nextFollowupAt: row.nextFollowupAt, approachedAt: row.approachedAt });
    if (open) qc.setQueryData<PersonDetailApi>(keys.person(id), (p) => p && { ...p, reminders: open });
    for (const [key, mine] of lists) {
      if (mine.length) qc.setQueryData<ReminderWithPerson[]>(key, (list = []) => [...list.filter((r) => r.personId !== id), ...mine].sort((a, b) => +new Date(a.dueAt) - +new Date(b.dueAt)));
    }
  };
}

/** The steps from "to meet" to "in my network". Each returns its undo. */
export function useToMeetWrites() {
  const qc = useQueryClient();
  const people = usePersonWrites();
  const reminders = useReminderWrites();
  return useMemo(
    () => ({
      approach({ id, meetReason }: Who, note: DoneNote | null): () => void {
        const restore = snapshot(qc, id);
        const open = qc.getQueryData<ReminderWithPerson[]>(keys.reminders({}))?.find((r) => r.personId === id);
        if (open) {
          const receipt = reminders.done(open, note);
          return () => {
            restore();
            reminders.undoDone(open, receipt);
          };
        }
        const completionId = crypto.randomUUID();
        const saved = saveDoneNote(qc, id, note);
        people.approach({ id, completionId, noteId: saved?.id, notePreview: saved?.preview, message: meetReason });
        return () => {
          restore();
          reminders.removeHistory({ id: completionId, personId: id });
          if (saved) deleteNote(qc, { id: saved.id, personId: id }, { undo: false });
        };
      },
      meet({ id }: Pick<Who, "id">, metAt: string, note: DoneNote | null): () => void {
        const restore = snapshot(qc, id);
        people.meet(id, metAt);
        const day = fromISODate(metAt);
        const saved = saveDoneNote(qc, id, note, metAt === toDay(new Date()) || !day ? undefined : new Date(day.setHours(12)));
        return () => {
          restore();
          people.unmeet(id);
          if (saved) deleteNote(qc, { id: saved.id, personId: id }, { undo: false });
        };
      },
    }),
    [qc, people, reminders],
  );
}
