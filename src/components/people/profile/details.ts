/** Small facts for the profile's details (pure; unit-tested in details.test.ts). */
import { parseBirthday } from "@/components/ui/date/birthday";

/** "Today · turns 40", "In 5 days", or the age when it isn't soon. */
export function birthdayNote(birthday: string, now: number): string | null {
  const b = parseBirthday(birthday);
  if (!b) return null;
  const today = new Date(new Date(now).setHours(0, 0, 0, 0));
  const inYear = (year: number) => new Date(year, b.month - 1, b.day);
  const thisYear = inYear(today.getFullYear());
  const next = thisYear < today ? inYear(today.getFullYear() + 1) : thisYear;
  const days = Math.round((next.getTime() - today.getTime()) / 86_400_000);
  const turns = b.year ? next.getFullYear() - b.year : null;
  if (days > 30) return turns ? `${turns - 1} years old` : null;
  const when = days === 0 ? "Today" : days === 1 ? "Tomorrow" : `In ${days} days`;
  return turns ? `${when} · turns ${turns}` : when;
}

type Fields = {
  headline?: string | null;
  company?: string | null;
  homeLocation?: unknown;
  birthday?: unknown;
  metContext?: string | null;
  metAt?: unknown;
  tags?: readonly unknown[] | null;
  activityIds: readonly string[];
};

/** What the card doesn't have yet, as the labels of the "add" chips. */
export function missingDetails(p: Fields, reachable: boolean): string[] {
  const have: [string, unknown][] = [
    ["Role", p.headline || p.company],
    ["City", p.homeLocation],
    ["Contact", reachable],
    ["Birthday", p.birthday],
    ["How you met", p.metContext || p.metAt],
    ["Things to do", p.activityIds.length],
    ["Tags", p.tags?.length],
  ];
  return have.filter(([, value]) => !value).map(([label]) => label);
}
