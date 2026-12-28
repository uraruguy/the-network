/**
 * Duplicate people: spotting likely duplicates in the index (and while a new name is typed), and the wording of a merge preview
 * (from mergePeople's report). Pure; unit-tested in duplicates.test.ts.
 */
import type { MergeReport } from "@/lib/queries/people";
import { fold } from "@/lib/text";

/** "Marko  Marković" and "marković, marko" → "marko markovic": case, accents, punctuation and word order don't count. */
export const nameKey = (name: string): string => nameWords(name).sort().join(" ");

const nameWords = (name: string) =>
  fold(name)
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .split(" ")
    .filter(Boolean);

/** Stable id of one duplicate group (its member ids), for "Not the same person". Changes when someone joins it. */
export const groupKey = (group: readonly { id: string }[]) =>
  group
    .map((p) => p.id)
    .sort()
    .join("+");

type Dupe = { id: string; displayName: string; createdAt?: Date | string | null };

const time = (d: Date | string | null | undefined) => (d ? new Date(d).getTime() : Infinity);

/**
 * People sharing a normalized name, two or more per group, oldest card first (usually the one
 * worth keeping). Groups the owner dismissed (`groupKey`) are left out; order is by name.
 */
export function likelyDuplicates<T extends Dupe>(people: readonly T[], dismissed: ReadonlySet<string> = new Set()): T[][] {
  const byKey = new Map<string, T[]>();
  for (const p of people) {
    const k = nameKey(p.displayName);
    if (!k) continue;
    const list = byKey.get(k);
    if (list) list.push(p);
    else byKey.set(k, [p]);
  }
  return [...byKey.entries()]
    .filter(([, g]) => g.length > 1 && !dismissed.has(groupKey(g)))
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, g]) => [...g].sort((a, b) => time(a.createdAt) - time(b.createdAt) || a.id.localeCompare(b.id)));
}

/** Folded, sorted words per display name: folding 1,500 names is too slow to repeat per keystroke. */
const words = new Map<string, string[]>();

/**
 * The person a name being typed most likely already is: the same name in any order, or, from the
 * second word on, every typed word is one of theirs with the last still being typed ("yam han" →
 * Hanako Yamada). A lone first name matches nobody: too many share it.
 */
export function existingMatch<T extends { displayName: string }>(people: readonly T[], typed: string): T | null {
  const terms = nameWords(typed);
  const key = [...terms].sort().join(" ");
  if (key.length < 3) return null;
  let best: T | null = null;
  for (const p of people) {
    let w = words.get(p.displayName);
    if (!w) words.set(p.displayName, (w = nameWords(p.displayName).sort()));
    if (w.length === terms.length && w.join(" ") === key) return p;
    if (terms.length < 2 || (best && best.displayName.length <= p.displayName.length)) continue;
    const rest = [...w];
    const whole = terms.slice(0, -1).every((t) => rest.includes(t) && rest.splice(rest.indexOf(t), 1));
    if (whole && rest.some((x) => x.startsWith(terms.at(-1)!))) best = p;
  }
  return best;
}

/** What a merge moves, in the order the preview lists it. Keys are mergePeople's `moved` counters. */
export const MOVED_LABELS = [
  ["notes", "Notes"],
  ["reminders", "Follow-ups"],
  ["history", "Past follow-ups"],
  ["mentions", "Mentions"],
  ["introduced", "Introductions"],
  ["chat_threads", "Chats"],
  ["person_categories", "Categories"],
  ["person_tags", "Tags"],
  ["person_activities", "Activities"],
  ["person_lists", "Lists"],
] as const;

export type MovedKind = (typeof MOVED_LABELS)[number][0];

/** Non-zero moves as `{ kind, label, count }` (import bookkeeping is left out). */
export function movedRows(moved: Record<string, number>) {
  return MOVED_LABELS.flatMap(([kind, label]) => ((moved[kind] ?? 0) > 0 ? [{ kind, label, count: moved[kind]! }] : []));
}

/** "3 notes · 1 follow-up" — for the toast after a merge. Empty when nothing moved. */
export function movedSummary(moved: Record<string, number>): string {
  return movedRows(moved)
    .map(({ label, count }) => `${count} ${count === 1 ? singular(label) : label.toLowerCase()}`)
    .join(" · ");
}

const singular = (label: string) => (label === "Categories" ? "category" : label === "Activities" ? "activity" : label.slice(0, -1).toLowerCase());

/** mergePeople's filled field names → what the owner calls them. */
const FIELD_LABELS: Record<string, string> = {
  firstName: "First name",
  lastName: "Last name",
  avatarUrl: "Photo",
  headline: "Role",
  company: "Company",
  homeLocationId: "Home city",
  metContext: "How you met",
  metAt: "Met on",
  metLocationId: "Met in",
  introducedById: "Introduced by",
  circle: "Circle",
  email: "Email",
  phone: "Phone",
  linkedin: "LinkedIn",
  xHandle: "X",
  instagram: "Instagram",
  website: "Website",
  birthday: "Birthday",
  howICanHelp: "How I can help",
  whatICanAsk: "What I can ask",
  followupCadenceDays: "Follow-up rhythm",
  languages: "Languages",
  interests: "Interests",
  meetReason: "Why you want to meet",
};

/** Filled-in details, labelled, in FIELD_LABELS order; legacy and bookkeeping fields (hobbies, last interaction) are left out. */
export function filledFields(fields: readonly string[]): string[] {
  const set = new Set(fields);
  return Object.entries(FIELD_LABELS).flatMap(([f, label]) => (set.has(f) ? [label] : []));
}

/** "Company, Email and Languages". */
export function listJoin(items: readonly string[]): string {
  if (items.length < 2) return items[0] ?? "";
  return `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
}

/** How much a card holds, read from the dry run that would merge it away (its notes and follow-ups move). */
export function cardCounts(report: Pick<MergeReport, "moved" | "factsMerged"> | undefined) {
  if (!report) return null;
  return { notes: (report.moved.notes ?? 0) + (report.factsMerged ? 1 : 0), followUps: report.moved.reminders ?? 0 };
}
