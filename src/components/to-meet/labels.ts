/** How dates and steps read on the To meet screens. Pure; unit-tested in labels.test.ts. */
import { fromISODate } from "@/components/ui/date/presets";
import { formatShortDate } from "@/lib/format";
import { listPhase, PICKS_PER_DAY, type Approach, type ListDates } from "@/lib/lists/plan";

export const listLabel = (l: { emoji: string | null; name: string }) => (l.emoji ? `${l.emoji} ${l.name}` : l.name);

/** "Sun, 20 Dec" for a calendar day. */
const dayLabel = (day: string, today: string) => formatShortDate(fromISODate(day), fromISODate(today)!);

/** What a list's dates mean right now. */
export function scheduleLabel(l: ListDates, today: string): string {
  const until = l.endsOn ? ` until ${dayLabel(l.endsOn, today)}` : "";
  switch (listPhase(l, today)) {
    case "on":
      return `You’re there${until}. ${PICKS_PER_DAY} people a day come up here and in your morning e-mail.`;
    case "upcoming":
      return `From ${dayLabel(l.startsOn!, today)}${until}. Then ${PICKS_PER_DAY} people a day come up here and in your morning e-mail.`;
    case "over":
      return `Ended ${dayLabel(l.endsOn!, today)}. Set new dates for your next visit.`;
    case "unscheduled":
      return "Set when you’re there, and a few people come up every day while you are.";
  }
}

/** Where someone stands, in a few words. */
export function stepLabel({ step, date, list }: Pick<Approach<unknown>, "step" | "date" | "list">, today: string): string {
  const day = date ? (date === today ? "today" : dayLabel(date, today)) : "";
  switch (step) {
    case "today":
      return list ? `Up today on ${listLabel(list)}` : date! < today ? `Since ${day}` : "Up today";
    case "next":
      return `Next up on ${listLabel(list!)}`;
    case "planned":
      return list ? `${listLabel(list)} from ${day}` : `Planned for ${day}`;
    case "waiting":
      return `Approached ${day}`;
    case "someday":
      return "No date yet";
  }
}

type JourneyPerson = {
  stage?: string;
  createdAt: string | Date;
  joinedAt?: string | Date | null;
  metAt?: string | null;
  sourceKind?: string | null;
  sourceRef?: string | null;
  history?: readonly { completedAt: string | Date }[];
};
export type JourneyStep = { label: string; date: string | null; detail?: string; done: boolean };

/** Added → approached → met. Null for contacts who were never on the To meet list. */
export function journeySteps(p: JourneyPerson): JourneyStep[] | null {
  if (p.stage !== "to_meet" && !p.joinedAt) return null;
  const until = p.joinedAt ? new Date(p.joinedAt).getTime() : Infinity;
  const approaches = (p.history ?? []).filter((h) => new Date(h.completedAt).getTime() <= until);
  const by = p.sourceKind === "mcp" ? `by ${p.sourceRef || "an agent"}` : p.sourceKind === "chat" ? "by the assistant" : undefined;
  const date = (d: string | Date) => formatShortDate(d);
  return [
    { label: "Added", date: date(p.createdAt), detail: by, done: true },
    { label: "Approached", date: approaches[0] ? date(approaches[0].completedAt) : null, detail: approaches.length > 1 ? `${approaches.length} times` : undefined, done: approaches.length > 0 },
    { label: "Met", date: p.joinedAt ? date(fromISODate(p.metAt?.slice(0, 10)) ?? p.joinedAt) : null, done: !!p.joinedAt },
  ];
}
