import "server-only";
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { planApproaches, type Approach, type PlanPerson } from "@/lib/lists/plan";
import { localDate, safeTimeZone, zonedTimeToUtc, type ISODate } from "@/lib/time/zoned";
import { forgetContact } from "./last-contact";
import { listLists, type ListRow } from "./lists";
import { getPerson, listPeopleIndex, OPEN_REMINDER_STATUSES, type PersonIndexRow } from "./people";
import { completeReminder, createReminder, ownerTimeZone, ownNoteId, rescheduleReminder, snoozeUntil, type CompleteOptions } from "./reminders";

/*
 * The path from "I want to meet them" to "in my network": approached (a follow-up history entry,
 * like any follow-up marked done), then met (people.stage + joined_at). Both are recorded and both
 * can be undone.
 */

const { people, reminders, reminderCompletions } = schema;
const ownPerson = (ownerId: string, id: string) => and(eq(people.ownerId, ownerId), eq(people.id, id), isNull(people.deletedAt));

export async function stageOf(ownerId: string, id: string) {
  const [row] = await db.select({ stage: people.stage }).from(people).where(ownPerson(ownerId, id));
  return row?.stage;
}

/** `planApproaches` over the owner's people and lists, on their calendar. */
export async function approachPlan(ownerId: string, timeZone: string, now = new Date()): Promise<Approach<PersonIndexRow, ListRow>[]> {
  const [index, lists] = await Promise.all([listPeopleIndex(ownerId), listLists(ownerId)]);
  return planFor(index, lists, timeZone, now);
}

export function planFor<P extends PlanPerson>(rows: P[], lists: ListRow[], timeZone: string, now = new Date()) {
  const tz = safeTimeZone(timeZone);
  return planApproaches(rows, lists, localDate(now, tz), (d) => localDate(new Date(d), tz));
}

/**
 * Records that you reached out. With an open follow-up that one is marked done; otherwise (a list
 * brought them up) it's a history entry of its own. Null if the person isn't the owner's.
 * Idempotent by `completionId`.
 */
export async function approachPerson(ownerId: string, personId: string, opts: CompleteOptions = {}) {
  const [person] = await db.select({ meetReason: people.meetReason }).from(people).where(ownPerson(ownerId, personId));
  if (!person) return null;
  if (opts.completionId) {
    const [seen] = await db.select({ id: reminderCompletions.id }).from(reminderCompletions).where(eq(reminderCompletions.id, opts.completionId));
    if (seen) return getPerson(ownerId, personId);
  }
  const [open] = await db
    .select({ id: reminders.id })
    .from(reminders)
    .where(and(eq(reminders.ownerId, ownerId), eq(reminders.personId, personId), inArray(reminders.status, [...OPEN_REMINDER_STATUSES])))
    .orderBy(reminders.dueAt)
    .limit(1);
  if (open) await completeReminder(ownerId, open.id, opts);
  else {
    const noteId = await ownNoteId(ownerId, opts.noteId);
    await db.transaction(async (tx) => {
      const now = new Date();
      const rows = await tx
        .insert(reminderCompletions)
        .values({ ...(opts.completionId ? { id: opts.completionId } : {}), ownerId, personId, noteId, message: person.meetReason, dueAt: now, completedAt: now, via: opts.via ?? "app" })
        .onConflictDoNothing()
        .returning({ id: reminderCompletions.id });
      if (rows.length) await tx.update(people).set({ lastInteractionAt: touched(now) }).where(ownPerson(ownerId, personId));
    });
  }
  return getPerson(ownerId, personId);
}

const touched = (at: Date) => sql`greatest(coalesce(${people.lastInteractionAt}, 'epoch'::timestamptz), ${at.toISOString()}::timestamptz)`;

/** "Not today": a follow-up `days` from now, which takes them out of their list's queue until then. */
export async function postponeApproach(ownerId: string, personId: string, days: number, id?: string) {
  const dueAt = snoozeUntil(days, await ownerTimeZone(ownerId));
  const reminder = await createReminder(ownerId, { id, personId, dueAt: dueAt.toISOString(), message: null, recurrence: "none" });
  return reminder?.status === "done" ? rescheduleReminder(ownerId, reminder.id, dueAt) : reminder;
}

/**
 * They're in the network now. Open follow-ups were about approaching them, so they close at the
 * same instant as `joined_at`, which is how `unmeetPerson` finds them again. Repeats change nothing.
 */
export async function meetPerson(ownerId: string, id: string, metAt?: ISODate | null) {
  const now = new Date();
  const tz = await ownerTimeZone(ownerId);
  const today = localDate(now, tz);
  // A device ahead of the owner's time zone may already be on tomorrow.
  const day = metAt && metAt < today ? metAt : today;
  await db.transaction(async (tx) => {
    const met = await tx
      .update(people)
      .set({ stage: "network", joinedAt: now, metAt: day, lastInteractionAt: touched(day < today ? zonedTimeToUtc(day, 12, 0, tz) : now) })
      .where(and(ownPerson(ownerId, id), eq(people.stage, "to_meet")))
      .returning({ id: people.id });
    if (!met.length) return;
    await tx
      .update(reminders)
      .set({ status: "done", doneAt: now })
      .where(and(eq(reminders.ownerId, ownerId), eq(reminders.personId, id), inArray(reminders.status, [...OPEN_REMINDER_STATUSES])));
  });
  return getPerson(ownerId, id);
}

/** Back to "to meet": undoes `meetPerson`, or moves someone who was added as a contact too early. */
export async function unmeetPerson(ownerId: string, id: string) {
  await db.transaction(async (tx) => {
    const [row] = await tx.select({ stage: people.stage, joinedAt: people.joinedAt }).from(people).where(ownPerson(ownerId, id)).for("update");
    if (row?.stage !== "network") return;
    await tx.update(people).set({ stage: "to_meet", joinedAt: null, ...(row.joinedAt ? { metAt: null } : {}) }).where(ownPerson(ownerId, id));
    if (row.joinedAt) {
      await forgetContact(tx, ownerId, id, row.joinedAt.toISOString());
      await tx
        .update(reminders)
        .set({ status: "pending", doneAt: null, sentAt: null })
        .where(and(eq(reminders.ownerId, ownerId), eq(reminders.personId, id), eq(reminders.status, "done"), eq(reminders.doneAt, row.joinedAt)));
    }
  });
  return getPerson(ownerId, id);
}

/**
 * For the e-mail's signed links (no session: the signature names the person). `open`: nothing has
 * happened since they came up, so the link still has something to do.
 */
export async function linkedPerson(id: string) {
  const [person] = await db
    .select({ ownerId: people.ownerId, name: people.displayName, reason: people.meetReason, stage: people.stage })
    .from(people)
    .where(and(eq(people.id, id), isNull(people.deletedAt)));
  if (!person) return null;
  const now = (await approachPlan(person.ownerId, await ownerTimeZone(person.ownerId))).find((a) => a.person.id === id);
  return { ...person, open: !!now && (!!now.list || now.step === "someday") };
}
