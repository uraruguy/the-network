"use client";
import { useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import { fromISODate, toISODate } from "@/components/ui/date/presets";
import { useNow } from "@/lib/clock";
import { planApproaches, type Approach } from "@/lib/lists/plan";
import { useQueryReady } from "@/lib/offline/useCacheReady";
import { keys } from "./keys";
import { useLists } from "./lists";
import { deleteNote } from "./notes";
import { useEveryone, usePersonWrites } from "./people";
import { saveDoneNote, useReminders, useReminderWrites, type DoneNote, type ReminderWithPerson } from "./reminders";
import type { ListRow, PersonIndexRow } from "./types";

export type PlannedPerson = Approach<PersonIndexRow, ListRow>;

const NONE: never[] = [];
const toDay = (d: string | Date) => toISODate(new Date(d));

/** Everyone to approach and when, as in the daily e-mail. */
export function useApproachPlan() {
  const everyone = useEveryone();
  const listsQuery = useLists();
  // The follow-ups behind "their date came": already cached by Home, and what "Approached" completes.
  useReminders();
  const ready = [useQueryReady(everyone), useQueryReady(listsQuery)].every(Boolean);
  const today = toDay(new Date(useNow()));
  const people = ready ? (everyone.data ?? NONE) : NONE;
  const lists = ready ? (listsQuery.data ?? NONE) : NONE;
  const plan = useMemo(() => planApproaches(people, lists, today, toDay), [people, lists, today]);
  return { plan, people, lists, today, ready };
}

type Who = Pick<PersonIndexRow, "id" | "meetReason">;

/** The steps from "to meet" to "in my network". Each returns its undo. */
export function useToMeetWrites() {
  const qc = useQueryClient();
  const people = usePersonWrites();
  const reminders = useReminderWrites();
  return useMemo(
    () => ({
      approach({ id, meetReason }: Who, note: DoneNote | null): () => void {
        const open = qc.getQueryData<ReminderWithPerson[]>(keys.reminders({}))?.find((r) => r.personId === id);
        if (open) {
          const receipt = reminders.done(open, note);
          return () => reminders.undoDone(open, receipt);
        }
        const completionId = crypto.randomUUID();
        const saved = saveDoneNote(qc, id, note);
        people.approach({ id, completionId, noteId: saved?.id, notePreview: saved?.preview, message: meetReason });
        return () => {
          reminders.removeHistory({ id: completionId, personId: id });
          if (saved) deleteNote(qc, { id: saved.id, personId: id }, { undo: false });
        };
      },
      meet({ id }: Pick<Who, "id">, metAt: string, note: DoneNote | null): () => void {
        people.meet(id, metAt);
        const day = fromISODate(metAt);
        const saved = saveDoneNote(qc, id, note, metAt === toDay(new Date()) || !day ? undefined : new Date(day.setHours(12)));
        return () => {
          people.unmeet(id);
          if (saved) deleteNote(qc, { id: saved.id, personId: id }, { undo: false });
        };
      },
    }),
    [qc, people, reminders],
  );
}
