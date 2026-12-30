"use client";
import { useQueryClient } from "@tanstack/react-query";
import { lazy, useCallback, useMemo, useState, type ReactNode } from "react";
import { firstName } from "@/components/people/first-name";
import { toast } from "@/components/ui/Toast";
import { WhenOpened } from "@/components/ui/WhenOpened";
import { useOnIdle } from "@/lib/idle";
import { keys } from "@/lib/queries/keys";
import type { ReminderWithPerson } from "@/lib/queries/reminders";
import { useToMeetWrites } from "@/lib/queries/to-meet";
import type { PersonIndexRow } from "@/lib/queries/types";

const loadDone = () => import("@/components/followups/DoneSheet");
const loadFollowUp = () => import("@/components/followups/FollowUpSheet");
const loadLists = () => import("./PersonListsSheet");
const DoneSheet = lazy(() => loadDone().then((m) => ({ default: m.DoneSheet })));
const FollowUpSheet = lazy(() => loadFollowUp().then((m) => ({ default: m.FollowUpSheet })));
const PersonListsSheet = lazy(() => loadLists().then((m) => ({ default: m.PersonListsSheet })));

export type ApproachPerson = Pick<PersonIndexRow, "id" | "displayName" | "meetReason" | "stage" | "listIds">;
type Which = "approach" | "meet" | "date" | "lists";
export type ApproachActions = Record<Which, (person: ApproachPerson) => void>;

/** What you can do with someone to meet, and the sheets it opens (render `sheets` once). */
export function useApproachActions(): { actions: ApproachActions; sheets: ReactNode } {
  const qc = useQueryClient();
  const writes = useToMeetWrites();
  const [person, setPerson] = useState<ApproachPerson | null>(null);
  const [sheet, setSheet] = useState<Which | null>(null);
  const [reminderId, setReminderId] = useState<string>();
  useOnIdle(() => [loadDone, loadFollowUp, loadLists].forEach((load) => load().catch(() => {})));

  const opener = useCallback((which: Which) => (p: ApproachPerson) => {
    setPerson(p);
    setReminderId(qc.getQueryData<ReminderWithPerson[]>(keys.reminders({}))?.find((r) => r.personId === p.id)?.id);
    setSheet(which);
  }, [qc]);
  const actions = useMemo(() => ({ approach: opener("approach"), meet: opener("meet"), date: opener("date"), lists: opener("lists") }), [opener]);
  const toggle = (which: Which) => (on: boolean) => setSheet((s) => (on ? which : s === which ? null : s));
  const name = person?.displayName ?? "";
  const first = firstName(name);
  const known = person?.stage !== "to_meet";

  const sheets = (
    <>
      <WhenOpened open={sheet === "approach"}>
        {(shown) => (
          <DoneSheet
            open={shown}
            onOpenChange={toggle("approach")}
            heading={known ? "In touch" : "Approached"}
            title={person?.meetReason || name}
            subtitle={person?.meetReason ? name : undefined}
            personName={name}
            onConfirm={(note) => person && toast.undo(known ? `In touch with ${first}` : `Approached ${first}`, writes.approach(person, note), { description: note ? "Note saved" : undefined })}
          />
        )}
      </WhenOpened>
      <WhenOpened open={sheet === "meet"}>
        {(shown) => (
          <DoneSheet
            open={shown}
            onOpenChange={toggle("meet")}
            mode="met"
            title={name}
            personName={name}
            onConfirm={(note, metAt) => person && toast.undo(`${first} is in your network`, writes.meet(person, metAt, note), { description: note ? "Note saved" : undefined })}
          />
        )}
      </WhenOpened>
      <WhenOpened open={sheet === "date"}>
        {(shown) => <FollowUpSheet open={shown} onOpenChange={toggle("date")} personId={person?.id ?? ""} personName={name} toMeet={!known} reminderId={reminderId} />}
      </WhenOpened>
      <WhenOpened open={sheet === "lists"}>{(shown) => <PersonListsSheet open={shown} onOpenChange={toggle("lists")} person={person} />}</WhenOpened>
    </>
  );
  return { actions, sheets };
}
