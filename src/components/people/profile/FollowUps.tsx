"use client";
import { AnimatePresence, motion } from "motion/react";
import { collapse } from "@/lib/motion";
import type { PersonDetailApi } from "@/lib/queries/types";
import { ReminderRow } from "./ReminderRow";

/** Open follow-ups, soonest first; nothing at all when there are none (the dock adds one). */
export function FollowUps({ person }: { person: PersonDetailApi }) {
  return (
    <AnimatePresence initial={false}>
      {person.reminders.length > 0 && (
        <motion.section key="follow-ups" aria-label="Follow-ups" variants={collapse} initial="initial" animate="animate" exit="exit">
          <ul className="surface mb-5 overflow-hidden rounded-lg">
            <AnimatePresence initial={false}>
              {person.reminders.map((r) => (
                // A repeating one that rolled to its next date folds away and comes back as the next.
                <motion.li
                  key={`${r.id}@${new Date(r.dueAt).getTime()}`}
                  variants={collapse}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                  className="relative overflow-hidden before:absolute before:right-0 before:top-0 before:left-14 before:h-[0.5px] before:bg-separator first:before:hidden"
                >
                  <ReminderRow r={r} personName={person.displayName} />
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </motion.section>
      )}
    </AnimatePresence>
  );
}
