"use client";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef } from "react";
import { digestTime, toDueAt } from "@/components/followups/recurrence";
import { plainTextToMarkdown } from "@/lib/notes/paste";
import { titleFromText } from "@/lib/notes/title";
import { useProfile } from "@/lib/queries/misc";
import { saveNote } from "@/lib/queries/notes";
import { usePeopleIndex, usePersonWrites } from "@/lib/queries/people";
import { useReminderWrites } from "@/lib/queries/reminders";
import { ComposerSheet } from "./add/ComposerSheet";
import type { ComposerValues } from "./add/properties";
import { existingMatch } from "./duplicates";
import { emptyPerson, toPersonInput } from "./PersonForm";
import { joinQuickAdd, useQuickAddHosted } from "./QuickAddPersonHost";

export { openQuickAdd, QuickAddPersonHost } from "./QuickAddPersonHost";

export type QuickAddPersonSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Prefill the name (e.g. from a search that found nobody). */
  initialName?: string;
  /** Called with the new person's id after it's created (default: open their profile). */
  onCreated?: (id: string) => void;
};

/**
 * Meet someone, write it down, done: a name, what to remember (their first note) and any other
 * detail as a chip. The person exists instantly (optimistic, offline-safe); the note and the
 * follow-up queue behind the person's create (lib/queries/write-order), so they sync in order.
 */
export function QuickAddPersonSheet({ open, onOpenChange, initialName = "", onCreated }: QuickAddPersonSheetProps) {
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
      const body = { personId, title: titleFromText(note), contentJson: null, contentMd: plainTextToMarkdown(note, { titleFirstLine: true }), contentText: note, kind: "note" as const, occurredAt: new Date().toISOString() };
      void saveNote(qc, crypto.randomUUID(), body, { isNew: true, sync: true });
    }
    if (v.followUp) {
      const dueAt = toDueAt(v.followUp.date, digestTime(profile?.digestHour));
      reminders.create({ personId, noteId: null, dueAt, message: v.followUp.message.trim() || null, recurrence: "none", recurrenceDays: null });
    }
    if (onCreated) onCreated(personId);
    else router.push(`/people/${personId}`);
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

/**
 * v1-compatible controlled entry point (People list, Today). With `QuickAddPersonHost` mounted it
 * drives the single app-wide sheet; otherwise it renders its own.
 */
export function NewPersonSheet({ open, onClose, initialName }: { open: boolean; onClose: () => void; initialName?: string }) {
  const hosted = useQuickAddHosted();
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);
  useEffect(() => {
    if (!hosted || !open) return;
    // Opens the shared sheet; if the shortcut or the ?new=1 deep link got there first, its close is reported to us too.
    joinQuickAdd(initialName, () => onCloseRef.current());
  }, [hosted, open, initialName]);
  if (hosted) return null;
  return <QuickAddPersonSheet open={open} onOpenChange={(o) => !o && onClose()} initialName={initialName} />;
}
