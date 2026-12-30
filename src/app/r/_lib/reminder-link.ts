import "server-only";
import { createHash } from "node:crypto";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { completeReminder, snoozeReminder } from "@/lib/data/reminders";
import { approachPerson, linkedPerson, postponeApproach } from "@/lib/data/to-meet";
import { signAction, verifyAction } from "@/lib/signing";

/**
 * Shared by the e-mail confirm page (/r/<id>/<action>) and its POST endpoint
 * (/api/reminders/<id>/<action>). No session here: the HMAC signature is the authorization, and
 * the row's own owner id scopes every write. "done"/"snooze" name a reminder; "approached"/"later"
 * name a person a list brought up, who has no reminder.
 */

export const LINK_ACTIONS = ["done", "snooze", "approached", "later"] as const;
export type LinkAction = (typeof LINK_ACTIONS)[number];

export const SNOOZE_DAYS = 7;
/** A reminder not due within this window was already handled (or is not an e-mail's business). */
const SETTLED_AFTER_MS = 20 * 60 * 60 * 1000;
/** Lifetime of the signature minted for the page's secondary button. */
const ALTERNATE_TTL_SECONDS = 60 * 60;

const uuid = z.string().uuid();

export function parseLinkAction(value: string): LinkAction | null {
  return (LINK_ACTIONS as readonly string[]).includes(value) ? (value as LinkAction) : null;
}

const OTHER = { done: "snooze", snooze: "done", approached: "later", later: "approached" } as const;
export const otherAction = (action: LinkAction): LinkAction => OTHER[action];

/** Validates the link's shape and signature. Never throws. */
export function verifyReminderLink(id: string, action: string, exp: unknown, sig: unknown): action is LinkAction {
  if (!uuid.safeParse(id).success || !parseLinkAction(action)) return false;
  const expNum = typeof exp === "number" ? exp : typeof exp === "string" && /^\d{1,12}$/.test(exp) ? Number(exp) : NaN;
  if (typeof sig !== "string") return false;
  try {
    return verifyAction([id, action], expNum, sig);
  } catch {
    return false;
  }
}

/** A fresh short-lived signature for the other action on the same row (page's second button). */
export function signAlternate(id: string, action: LinkAction) {
  return { action, ...signAction([id, action], ALTERNATE_TTL_SECONDS) };
}

export type LinkedReminder = {
  id: string;
  ownerId: string;
  status: "pending" | "sent" | "done" | "snoozed";
  dueAt: Date;
  message: string | null;
  personName: string;
};

async function loadLinkedReminder(id: string): Promise<LinkedReminder | null> {
  const [row] = await db
    .select({
      id: schema.reminders.id,
      ownerId: schema.reminders.ownerId,
      status: schema.reminders.status,
      dueAt: schema.reminders.dueAt,
      message: schema.reminders.message,
      personName: schema.people.displayName,
      personDeletedAt: schema.people.deletedAt,
    })
    .from(schema.reminders)
    .innerJoin(schema.people, eq(schema.people.id, schema.reminders.personId))
    .where(eq(schema.reminders.id, id))
    .limit(1);
  if (!row || row.personDeletedAt) return null;
  const { personDeletedAt: _deleted, ...reminder } = row;
  return reminder;
}

/**
 * True when there's nothing left to do from the e-mail: completed, or no longer due (already
 * snoozed, or a recurring follow-up that moved on). Makes double taps and replays harmless.
 */
export function isSettled(r: Pick<LinkedReminder, "status" | "dueAt">, now = Date.now()): boolean {
  return r.status === "done" || r.dueAt.getTime() > now + SETTLED_AFTER_MS;
}

const dayFmt = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short" });

/** "Tue, 14 Oct". */
export const formatDay = (d: Date) => dayFmt.format(d);

/** Subtitle when the reminder has no message of its own: "Due today" / "Overdue since Tue, 14 Oct". */
export function dueLabel(r: Pick<LinkedReminder, "dueAt">, now = Date.now()): string {
  return r.dueAt.getTime() < now - 24 * 60 * 60 * 1000 ? `Overdue since ${formatDay(r.dueAt)}` : "Due today";
}

export type Link = {
  /** First name. */
  name: string;
  title: string;
  subtitle: string;
  /** Nothing left to do, and why. Makes double taps and replays harmless. */
  settled: { title: string; subtitle: string; done: boolean } | null;
  apply: () => Promise<unknown>;
};

/** What a verified link is about. Null when it no longer exists. */
export async function loadLink(id: string, action: LinkAction): Promise<Link | null> {
  if (action === "approached" || action === "later") {
    const p = await linkedPerson(id);
    if (!p) return null;
    const name = firstWord(p.name);
    return {
      name,
      title: p.stage === "to_meet" ? `Approach ${name}` : `Get in touch with ${name}`,
      subtitle: p.reason ?? "They’re on your list for today.",
      settled: p.open ? null : { title: "All set", subtitle: `${name} is off today’s list.`, done: true },
      apply: () => (action === "approached" ? approachPerson(p.ownerId, id, { via: "email", completionId: dailyId(id, action) }) : postponeApproach(p.ownerId, id, SNOOZE_DAYS, dailyId(id, action))),
    };
  }
  const r = await loadLinkedReminder(id);
  if (!r) return null;
  const name = firstWord(r.personName);
  const done = r.status === "done";
  return {
    name,
    title: `Follow up with ${name}`,
    subtitle: r.message ?? dueLabel(r),
    settled: !isSettled(r)
      ? null
      : done
        ? { title: "Done", subtitle: `${name} is off your list.`, done }
        : r.status === "snoozed"
          ? { title: "Snoozed", subtitle: `${name} will be back on ${formatDay(r.dueAt)}.`, done }
          : { title: "All set", subtitle: `Next follow-up with ${name} on ${formatDay(r.dueAt)}.`, done },
    apply: () => (action === "done" ? completeReminder(r.ownerId, r.id, { via: "email" }) : snoozeReminder(r.ownerId, r.id, SNOOZE_DAYS)),
  };
}

/** The same id for the same tap on the same day, so a double submit writes one row. */
function dailyId(personId: string, action: LinkAction): string {
  const h = createHash("sha256").update(`${personId}:${action}:${new Date().toISOString().slice(0, 10)}`).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

const firstWord = (name: string) => name.split(" ")[0] ?? name;
