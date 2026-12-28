"use client";
import { onlineManager, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useMemo } from "react";
import { digestTime, toDueAt } from "@/components/followups/recurrence";
import { toast } from "@/components/ui/Toast";
import { noteFromText } from "@/lib/notes/from-text";
import type { Stage } from "@/lib/constants";
import { useLists } from "@/lib/queries/lists";
import { useProfile } from "@/lib/queries/misc";
import { saveNote } from "@/lib/queries/notes";
import { useEveryone, usePersonWrites } from "@/lib/queries/people";
import { useReminderWrites } from "@/lib/queries/reminders";
import { ComposerSheet } from "./add/ComposerSheet";
import { REASON_MAX, withoutHidden, type ComposerValues } from "./add/properties";
import { existingMatch } from "./duplicates";
import { emptyPerson, toPersonInput } from "./PersonForm";

type QuickAddPersonSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Prefilled, e.g. from a search that found nobody. */
  name?: string;
  stage?: Stage;
  listIds?: string[];
};

/**
 * Meet someone, write it down, done: a name, what to remember (their first note) and any other
 * detail as a chip. Or someone you have yet to meet: then what you write is why. The person exists
 * instantly (optimistic, offline-safe); the note and the follow-up queue behind the person's create
 * (lib/queries/write-order), so they sync in order.
 */
export function QuickAddPersonSheet({ open, onOpenChange, name = "", stage = "network", listIds }: QuickAddPersonSheetProps) {
  const router = useRouter();
  const qc = useQueryClient();
  const people = usePersonWrites();
  const reminders = useReminderWrites();
  const { data: profile } = useProfile();
  // Mounted closed long before it opens: fold the names for the "already in your network" hint now, not on a keystroke.
  const { data: index } = useEveryone();
  const { data: lists } = useLists();
  useEffect(() => {
    if (!index) return;
    const t = setTimeout(() => existingMatch(index, "warm up"), 2000);
    return () => clearTimeout(t);
  }, [index]);
  const initial = useMemo<ComposerValues>(() => ({ ...emptyPerson, displayName: name, listIds: (listIds ?? []).filter((id) => lists?.some((l) => l.id === id)), stage, followUp: null }), [name, stage, listIds, lists]);

  const create = (values: ComposerValues, note: string) => {
    const v = withoutHidden(values);
    const toMeet = v.stage === "to_meet";
    const personId = people.create({ ...toPersonInput(v), stage: v.stage, ...(toMeet ? { meetReason: note.slice(0, REASON_MAX) || null } : {}) });
    // Written as a note before switching to "to meet": too long for a reason, so it stays a note as well.
    if (note && (!toMeet || note.length > REASON_MAX)) {
      const body = { personId, ...noteFromText(note), contentJson: null, kind: "note" as const, occurredAt: new Date().toISOString() };
      void saveNote(qc, crypto.randomUUID(), body, { isNew: true, sync: true });
    }
    if (v.followUp) {
      const dueAt = toDueAt(v.followUp.date, digestTime(profile?.digestHour));
      reminders.create({ personId, noteId: null, dueAt, message: v.followUp.message.trim() || null, recurrence: "none", recurrenceDays: null });
    }
    // Adding people to meet often goes several at a time: stay where they were found.
    if (toMeet) {
      toast.success(`${v.displayName.trim()} added to To meet`, { action: { label: "Open", onClick: () => router.push(`/people/${personId}`) } });
      return;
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
