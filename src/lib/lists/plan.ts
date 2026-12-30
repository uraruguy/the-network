/**
 * Who to approach, and when. Pure, and shared by the app and the daily e-mail so both always name
 * the same people.
 *
 * Someone comes up either on a date of their own (an open follow-up) or because a list they're on
 * is on: the owner said when they're there ("Ljubljana, 20 Dec – 5 Jan"), once, for everyone on it.
 * A list hands out a few people a day, longest-waiting first, until each has been approached since
 * it started. Contacts on such a list come up too, unless you've been in touch since it started.
 */
import type { List } from "@/lib/db/schema";
import type { Stage } from "@/lib/constants";
import type { ISODate } from "@/lib/time/zoned";

/** People one list suggests per day. */
export const PICKS_PER_DAY = 3;

export type ListDates = Pick<List, "startsOn" | "endsOn">;
export type PlanList = ListDates & Pick<List, "id" | "name" | "emoji">;

export type ListPhase = "on" | "upcoming" | "over" | "unscheduled";

export function listPhase({ startsOn, endsOn }: ListDates, today: ISODate): ListPhase {
  if (!startsOn) return "unscheduled";
  if (startsOn > today) return "upcoming";
  return endsOn && endsOn < today ? "over" : "on";
}

type When = string | Date | null;
/** An index row; the fields added later are optional because an offline cache may predate them. */
export type PlanPerson = { id: string; stage?: Stage; listIds?: string[]; nextFollowupAt: When; approachedAt?: When; lastInteractionAt: When; createdAt: string | Date };

/**
 * - `today`: their date has come, or a list that is on picked them for today
 * - `next`: on a list that is on, after today's picks
 * - `planned`: their date is ahead, or their list starts later
 * - `waiting`: approached, nothing planned since
 * - `someday`: no date and no list with dates
 */
export type Step = "today" | "next" | "planned" | "waiting" | "someday";
export type Approach<P, L = PlanList> = {
  person: P;
  step: Step;
  /** The day they come up (`today`/`planned`) or were approached (`waiting`). */
  date: ISODate | null;
  /** The list that brings them up; null when they have a date of their own. */
  list: L | null;
};

export function planApproaches<P extends PlanPerson, L extends PlanList>(people: readonly P[], lists: readonly L[], today: ISODate, toDay: (d: string | Date) => ISODate): Approach<P, L>[] {
  const on = lists.filter((l) => listPhase(l, today) === "on");
  const upcoming = lists.filter((l) => listPhase(l, today) === "upcoming").sort((a, b) => (a.startsOn! < b.startsOn! ? -1 : 1));
  const queues = new Map(on.map((l) => [l.id, { list: l, people: [] as P[], doneToday: 0 }]));
  const out: Approach<P, L>[] = [];

  for (const person of people) {
    const toMeet = person.stage === "to_meet";
    const listIds = person.listIds ?? [];
    const reachedAt = toMeet ? person.approachedAt : person.lastInteractionAt;
    const reached = reachedAt ? toDay(reachedAt) : null;
    if (reached === today) for (const id of listIds) if (queues.has(id)) queues.get(id)!.doneToday++;

    if (person.nextFollowupAt) {
      const date = toDay(person.nextFollowupAt);
      if (toMeet) out.push({ person, step: date <= today ? "today" : "planned", date, list: null });
      continue;
    }
    const current = on.find((l) => listIds.includes(l.id) && (!reached || reached < l.startsOn!));
    if (current) {
      queues.get(current.id)!.people.push(person);
      continue;
    }
    if (!toMeet) continue;
    if (reached) {
      out.push({ person, step: "waiting", date: reached, list: null });
      continue;
    }
    const list = upcoming.find((l) => listIds.includes(l.id)) ?? null;
    out.push({ person, step: list ? "planned" : "someday", date: list?.startsOn ?? null, list });
  }

  for (const { list, people: queue, doneToday } of queues.values()) {
    const picks = Math.max(0, PICKS_PER_DAY - doneToday);
    queue.sort(longestWaiting).forEach((person, i) => out.push({ person, step: i < picks ? "today" : "next", date: i < picks ? today : null, list }));
  }
  return out;
}

const time = (d: When) => (d ? new Date(d).getTime() : 0);

/** People to meet before contacts; then whoever has waited longest. */
function longestWaiting(a: PlanPerson, b: PlanPerson): number {
  const meet = Number(b.stage === "to_meet") - Number(a.stage === "to_meet");
  if (meet) return meet;
  const since = (p: PlanPerson) => (p.stage === "to_meet" ? time(p.createdAt) : time(p.lastInteractionAt));
  return since(a) - since(b) || a.id.localeCompare(b.id);
}
