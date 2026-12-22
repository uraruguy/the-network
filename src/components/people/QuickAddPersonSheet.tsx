"use client";
import { onlineManager, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useMemo } from "react";
import { digestTime, toDueAt } from "@/components/followups/recurrence";
import { toast } from "@/components/ui/Toast";
import { noteFromText } from "@/lib/notes/from-text";
import { useProfile } from "@/lib/queries/misc";
import { saveNote } from "@/lib/queries/notes";
import { usePeopleIndex, usePersonWrites } from "@/lib/queries/people";
import { useReminderWrites } from "@/lib/queries/reminders";
import { ComposerSheet } from "./add/ComposerSheet";
import type { ComposerValues } from "./add/properties";
import { existingMatch } from "./duplicates";
import { emptyPerson, toPersonInput } from "./PersonForm";

type QuickAddPersonSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Prefill the name (e.g. from a search that found nobody). */
  initialName?: string;
};

/**
 * Meet someone, write it down, done: a name, what to remember (their first note) and any other
 * detail as a chip. The person exists instantly (optimistic, offline-safe); the note and the
 * follow-up queue behind the person's create (lib/queries/write-order), so they sync in order.
 */
export function QuickAddPersonSheet({ open, onOpenChange, initialName = "" }: QuickAddPersonSheetProps) {
  const router = useRouter();
  const qc = useQueryClient();
  const people = usePersonWrites();
  const reminders = useReminderWrites();
  const { data: profile } = useProfile();
  // Mounted closed long before it opens: fold the names for the "already in your network" hint now, not on a keystroke.
  const { data: index } = usePeopleIndex();
  useEffect(() => {
    if (!index) return;
    const t = setTimeout(() => existingMatch(index, "warm up"), 2000);
    return () => clearTimeout(t);
  }, [index]);
  const initial = useMemo<ComposerValues>(() => ({ ...emptyPerson, displayName: initialName, followUp: null }), [initialName]);

  const create = (v: ComposerValues, note: string) => {
    const personId = people.create(toPersonInput(v));
    if (note) {
      const body = { personId, ...noteFromText(note), contentJson: null, kind: "note" as const, occurredAt: new Date().toISOString() };
      void saveNote(qc, crypto.randomUUID(), body, { isNew: true, sync: true });
    }
    if (v.followUp) {
      const dueAt = toDueAt(v.followUp.date, digestTime(profile?.digestHour));
      reminders.create({ personId, noteId: null, dueAt, message: v.followUp.message.trim() || null, recurrence: "none", recurrenceDays: null });
    }
    // Offline the new page can't load, and the browser would leave the app for its offline page.
    if (onlineManager.isOnline()) router.push(`/people/${personId}`);
    else toast.success(`${v.displayName.trim()} added`, { description: "Syncs when you’re back online." });
  };

  return (
    <ComposerSheet
      open={open}
      onOpenChange={onOpenChange}
      mode="add"
      title="New person"
      submitLabel="Add"
      initial={initial}
      onSubmit={create}
      onOpenExisting={(id) => {
        onOpenChange(false);
        router.push(`/people/${id}`);
      }}
    />
  );
}
