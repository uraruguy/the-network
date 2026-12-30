"use client";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRightLeft, Bell, Pin, PinOff, Trash2 } from "lucide-react";
import { lazy, useState } from "react";
import { TargetMenu } from "@/components/people/profile/deferred";
import { WhenOpened } from "@/components/ui/WhenOpened";
import { useToday } from "@/components/people/profile/useToday";
import { toast } from "@/components/ui/Toast";
import { collapse } from "@/lib/motion";
import { groupNotes, sortNotes, type NoteSection } from "@/lib/notes/grouping";
import { displayTitle } from "@/lib/notes/title";
import { useNoteActions } from "@/lib/queries/notes";
import type { NoteSummary } from "@/lib/queries/types";
import { NoteRow } from "./NoteRow";

const FollowUpSheet = lazy(() => import("@/components/followups/FollowUpSheet").then((m) => ({ default: m.FollowUpSheet })));
const MovePersonSheet = lazy(() => import("./MovePersonSheet").then((m) => ({ default: m.MovePersonSheet })));

type Props = {
  notes: NoteSummary[];
  personId: string;
  personName: string;
  /** Only the newest few (pinned first), without date headings. */
  limit?: number;
};

const recent = (notes: NoteSummary[], limit: number): NoteSection<NoteSummary>[] => {
  const sorted = sortNotes(notes);
  return [{ key: "recent", label: "", items: [...sorted.filter((n) => n.pinned), ...sorted.filter((n) => !n.pinned)].slice(0, limit) }];
};

/**
 * A person's notes, newest first; the full list is grouped like Apple Notes (Pinned, Today, …).
 * Long-press / right-click a row: Pin, Follow up…, Move to person…, Delete (with Undo).
 * Focused row + ⌘⌫ deletes.
 */
export function NotesList({ notes, personId, personName, limit }: Props) {
  const today = useToday();
  const actions = useNoteActions();
  const sections = limit ? recent(notes, limit) : groupNotes(notes, today);
  // The last note a sheet was opened for stays in it while the sheet slides away.
  const [target, setTarget] = useState<NoteSummary | null>(null);
  const [sheet, setSheet] = useState<"followUp" | "move" | null>(null);
  const show = (which: "followUp" | "move", n: NoteSummary) => {
    setTarget(n);
    setSheet(which);
  };

  const menu = (id: string) => {
    const n = notes.find((x) => x.id === id);
    if (!n) return null;
    return {
      title: displayTitle(n),
      items: [
        { label: n.pinned ? "Unpin" : "Pin", icon: n.pinned ? <PinOff /> : <Pin />, onSelect: () => actions.setPinned(n, !n.pinned) },
        { label: "Follow up…", icon: <Bell />, onSelect: () => show("followUp", n) },
        { label: "Move to person…", icon: <ArrowRightLeft />, onSelect: () => show("move", n) },
        "separator" as const,
        { label: "Delete", icon: <Trash2 />, destructive: true, shortcut: "⌘⌫", onSelect: () => actions.remove(n) },
      ],
    };
  };

  return (
    <>
      <TargetMenu menu={menu} className="surface overflow-hidden rounded-lg">
        {sections.map((section, s) => (
          <section key={section.key} aria-label={section.label || "Recent notes"} className="not-first:border-t-[0.5px] not-first:border-separator">
            {section.label && <h3 className="px-4 pt-4 text-footnote font-semibold text-fg-2">{section.label}</h3>}
            <ul>
              <AnimatePresence initial={false}>
                {section.items.map((n, i) => (
                  <motion.li
                    key={n.id}
                    data-menu-id={n.id}
                    variants={collapse}
                    initial="initial"
                    animate="animate"
                    exit="exit"
                    className="relative overflow-hidden before:absolute before:right-0 before:top-0 before:left-4 before:h-[0.5px] before:bg-separator first:before:hidden"
                  >
                    <NoteRow
                      note={n}
                      today={today}
                      ahead={s === 0 && i < 8}
                      onKeyDown={(e) => {
                        if ((e.metaKey || e.ctrlKey) && e.key === "Backspace") {
                          e.preventDefault();
                          actions.remove(n);
                        }
                      }}
                    />
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          </section>
        ))}
      </TargetMenu>

      <WhenOpened open={sheet === "move"}>
        {(open) => (
          <MovePersonSheet
            open={open}
            onOpenChange={(o) => !o && setSheet(null)}
            currentPersonId={personId}
            onMove={(to) => {
              if (!target) return;
              actions.move(target, to.id);
              toast.success(`Moved to ${to.displayName}`);
            }}
          />
        )}
      </WhenOpened>
      <WhenOpened open={sheet === "followUp"}>
        {(open) => (
          <FollowUpSheet
            open={open}
            onOpenChange={(o) => !o && setSheet(null)}
            personId={personId}
            personName={personName}
            noteId={target?.id ?? null}
            defaultMessage={target ? displayTitle(target) : undefined}
          />
        )}
      </WhenOpened>
    </>
  );
}
