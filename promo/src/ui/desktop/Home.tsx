import type { ReactNode } from "react";
import { ArrowRight, Check, FileText, MessageSquare, Phone, Search, Sparkles, UserPlus, Users } from "lucide-react";
import { Avatar } from "../../kit/Avatar";
import { DUE, OWNER, THIS_WEEK, TODAY_LABEL, type FollowUp, type Warmth } from "../../data/demo";
import { Caret, ClearButton, Highlight, Kbd, WARMTH_COLOR, cn } from "./parts";
import { matching, totalFor } from "./people-data";

type RowState = { check: number; collapse: number };

/** Main-area position and type of the people count in the greeting: the hook's counter lands on it. */
export const COUNT_AT = { x: 501.23, y: 153 };

function ReminderRow({ f, state, upcoming, first }: { f: FollowUp; state?: RowState; upcoming?: boolean; first?: boolean }) {
  const check = state?.check ?? 0;
  const collapse = state?.collapse ?? 0;
  const pop = check > 0 ? 1 + 0.22 * Math.sin(Math.min(1, check) * Math.PI) : 1;
  return (
    <li
      className={cn("relative overflow-hidden", !first && "before:absolute before:top-0 before:right-0 before:left-[108px] before:h-[0.5px] before:bg-separator")}
      style={{ height: 64 * (1 - collapse), opacity: 1 - collapse * 1.2 }}
    >
      <div className="flex min-h-[64px] items-center pr-4 pl-1.5">
        <span className="grid size-11 shrink-0 place-items-center rounded-full">
          <span
            className={cn("grid size-[24px] place-items-center rounded-full border-[1.5px]", check > 0.05 ? "border-accent-fill bg-accent-fill text-accent-fg" : "border-fg-4")}
            style={{ transform: `scale(${pop})` }}
          >
            <span style={{ transform: `scale(${0.5 + 0.5 * Math.min(1, check * 1.6)})`, opacity: Math.min(1, check * 2) }} className="grid place-items-center">
              <Check size={14} strokeWidth={3} />
            </span>
          </span>
        </span>
        <span className="flex min-w-0 flex-1 items-center gap-3 self-stretch py-2.5">
          <Avatar name={f.name} size={40} />
          <span className="min-w-0 flex-1" style={{ opacity: 1 - 0.5 * Math.min(1, check) }}>
            <span className="flex items-baseline gap-2">
              <span className="min-w-0 flex-1 truncate text-headline text-fg">{f.name}</span>
              <span className={cn("shrink-0 text-footnote", upcoming ? "text-fg-3" : "text-accent-text")}>{f.when}</span>
            </span>
            <span className="block truncate text-subhead text-fg-2">{f.text}</span>
          </span>
        </span>
      </div>
    </li>
  );
}

function Section({ title, count, action, children }: { title: string; count?: number; action?: ReactNode; children: ReactNode }) {
  return (
    <section>
      <div className="mb-2.5 flex items-center justify-between gap-3 px-1">
        <h2 className="flex items-baseline gap-2 text-title3 text-fg">
          {title}
          {count !== undefined && <span className="text-subhead font-medium text-fg-3 tabular-nums">{count}</span>}
        </h2>
        {action && <span className="inline-flex items-center gap-1 text-subhead font-medium text-accent-text">{action}</span>}
      </div>
      <ul className="surface overflow-hidden rounded-lg">{children}</ul>
    </section>
  );
}

const RECENT = ["Hanako Yamada", "Max Mustermann", "Marie Dupont", "John Doe", "Janez Novak", "Ola Nordmann", "Sven Svensson", "Petra Kovač"];

/** Close and active people without contact for two months. Juan leaves the list with the import. */
const RECONNECT: { name: string; ago: string; warmth: Warmth }[] = [
  { name: "Juan Pérez", ago: "3 mo", warmth: "active" },
  { name: "Matti Meikäläinen", ago: "4 mo", warmth: "inner" },
  { name: "Ivan Ivanov", ago: "2 mo", warmth: "inner" },
  { name: "Jane Smith", ago: "5 mo", warmth: "active" },
  { name: "Zhang San", ago: "2 mo", warmth: "active" },
  { name: "Li Si", ago: "2 mo", warmth: "active" },
];

const NOTES = [
  { icon: Phone, title: "Call: she's in Berlin 12–15 May for a client workshop", who: "Hanako Yamada", when: "2h ago" },
  { icon: Users, title: "Coffee at Fuglen after the design conference", who: "Hanako Yamada", when: "5h ago" },
  { icon: MessageSquare, title: "Sent Ola the intro to Sven", who: "Ola Nordmann", when: "Yesterday" },
  { icon: FileText, title: "Padel: lost 6–4 6–3, rematch on Saturday", who: "John Doe", when: "Tue" },
];
const IMPORTED_NOTE = { icon: FileText, title: "Web Summit Lisbon, day 2", who: "Anna Kowalska", when: "now" };

const Glyph = ({ children }: { children: ReactNode }) => <span className="grid size-10 shrink-0 place-items-center rounded-full bg-fill-1 text-fg-3">{children}</span>;

/** The live results under the search field (PeopleSearch): six people, all of them, add, the keys. */
function Results({ query, appear }: { query: string; appear: number }) {
  const people = matching(query).slice(0, 6);
  const total = totalFor(query);
  const row = "relative flex min-h-13 items-center gap-3 rounded-md px-3 py-1.5";
  return (
    <div className="surface mt-2.5 overflow-hidden rounded-lg text-left elevation-e3" style={{ opacity: appear, transform: `translateY(${(1 - appear) * -8}px)` }}>
      <div className="relative p-1.5">
        <span className="absolute inset-x-1.5 top-1.5 h-13 rounded-md bg-accent-soft" />
        {people.map((p) => (
          <div key={p.name} className={row}>
            <Avatar name={p.name} size={40} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-body text-fg">
                <Highlight text={p.name} q={query} />
              </span>
              <span className="block truncate text-footnote text-fg-3">
                <Highlight text={[p.role, p.company, p.city].filter(Boolean).join(" · ")} q={query} />
              </span>
            </span>
            <span className="text-body">{p.flag}</span>
          </div>
        ))}
        {total > 6 && (
          <div className={row}>
            <Glyph>
              <ArrowRight size={18} strokeWidth={2.2} />
            </Glyph>
            <span className="text-body text-fg-2">See all {total} people</span>
          </div>
        )}
        <div className={row}>
          <Glyph>
            <UserPlus size={18} strokeWidth={2.2} />
          </Glyph>
          <span className="text-body text-fg-2">
            Add <span className="font-semibold text-fg">{query}</span>
          </span>
        </div>
      </div>
      <div className="flex gap-4 border-t-[0.5px] border-separator px-4 py-2 text-caption text-fg-3">
        {[
          ["↵", "Open"],
          ["⌘↵", "New note"],
          ["↑↓", "Move"],
        ].map(([k, label]) => (
          <span key={k} className="flex items-center gap-1.5">
            <Kbd>{k}</Kbd> {label}
          </span>
        ))}
      </div>
    </div>
  );
}

/**
 * Desktop Home (TodayView): the greeting with the counts, the search field with the people you
 * opened last, then Due + This week next to Reconnect + Recent notes. While `query` is set the
 * results take the place of everything under the field.
 */
export function HomePage({
  rows = {},
  stats,
  query = "",
  caret,
  results = 1,
  hideCount,
  fresh = 0,
  bump = 0,
  imported,
}: {
  rows?: Record<string, RowState>;
  stats: { people: number; cities: number; due: number };
  query?: string;
  caret?: boolean;
  /** 0..1: the results panel opening. */
  results?: number;
  /** The hook's counter is still flying into the people count. */
  hideCount?: boolean;
  /** 1..0: the people count just changed (accent, fading into the line). */
  fresh?: number;
  /** 0..1 pulse of the counts line (new people just filed). */
  bump?: number;
  /** After the paste import: Juan leaves Reconnect, the new note tops Recent notes. */
  imported?: boolean;
}) {
  const dueLeft = DUE.filter((f) => (rows[f.name]?.collapse ?? 0) < 0.5).length;
  const tint = `color-mix(in oklab, var(--accent-text) ${fresh * 100}%, var(--fg-2))`;
  return (
    <div className="mx-auto" style={{ maxWidth: 1100, padding: "32px 40px" }}>
      <header className="pb-7 text-center" style={{ paddingTop: 54 }}>
        <p className="text-subhead text-fg-3">{TODAY_LABEL}</p>
        <h1 className="mt-0.5 text-large-title text-fg">Good afternoon, {OWNER}</h1>
        <p className="mt-1 min-h-5 text-subhead text-fg-2 tabular-nums" style={bump > 0 ? { transform: `scale(${1 + 0.5 * bump})` } : undefined}>
          <span style={{ color: tint }}>
            <span style={hideCount ? { opacity: 0 } : undefined}>{stats.people}</span> people
          </span>
          {" · "}
          {stats.cities} cities{" · "}
          <span className="font-medium text-accent-text">{stats.due} due</span>
        </p>
      </header>
      <div className="mx-auto" style={{ maxWidth: 640 }}>
        <div className="surface flex items-center gap-3 rounded-lg pr-4 pl-[18px]" style={{ height: 58, borderColor: "var(--accent)", boxShadow: "0 0 0 4px var(--accent-soft), var(--shadow-e2)" }}>
          <Search size={21} strokeWidth={2.2} className="shrink-0 text-fg-3" />
          <span className="flex-1 text-title3 font-normal">
            {query ? <span className="text-fg">{query}</span> : null}
            <Caret on={caret} />
            {!query && <span className="text-fg-3">Search people</span>}
          </span>
          {query ? <ClearButton size={24} /> : <Kbd>⌘K</Kbd>}
        </div>
        {query ? (
          <Results query={query} appear={results} />
        ) : (
          <div className="mt-5 flex justify-center gap-1 pb-1">
            {RECENT.map((name) => (
              <span key={name} className="flex flex-col items-center gap-[7px] py-1.5" style={{ width: 74 }}>
                <Avatar name={name} size={58} />
                <span className="text-caption font-medium text-fg-2">{name.split(" ")[0]}</span>
              </span>
            ))}
          </div>
        )}
      </div>
      {!query && (
        <div className="mt-12 grid gap-10" style={{ gridTemplateColumns: "minmax(0,1fr) minmax(0,22rem)" }}>
          <div className="min-w-0 space-y-8">
            <Section title="Due" count={dueLeft}>
              {DUE.map((f, i) => (
                <ReminderRow key={f.name} f={f} state={rows[f.name]} first={i === 0 || (rows[DUE[i - 1]!.name]?.collapse ?? 0) > 0.99} />
              ))}
            </Section>
            <Section title="This week" count={THIS_WEEK.length}>
              {THIS_WEEK.map((f, i) => (
                <ReminderRow key={f.name} f={f} upcoming first={i === 0} />
              ))}
            </Section>
          </div>
          <div className="min-w-0 space-y-8">
            <Section title="Reconnect" action="See all">
              {RECONNECT.filter((m) => !imported || m.name !== "Juan Pérez")
                .slice(0, 5)
                .map((m) => (
                  <li key={m.name} className="flex min-h-14 items-center gap-3 px-4 py-2">
                    <Avatar name={m.name} size={36} />
                    <span className="min-w-0 flex-1 truncate text-body text-fg">{m.name}</span>
                    <span className="text-footnote text-fg-3">{m.ago} ago</span>
                    <span className="size-2 rounded-full" style={{ background: WARMTH_COLOR[m.warmth] }} />
                  </li>
                ))}
            </Section>
            <Section
              title="Recent notes"
              action={
                <>
                  <Sparkles size={14} /> Ask
                </>
              }
            >
              {(imported ? [IMPORTED_NOTE, ...NOTES] : NOTES).slice(0, 4).map((n, i, list) => (
                <li key={n.title} className={cn("relative flex min-h-14 items-center gap-3 px-4 py-2.5", i < list.length - 1 && "after:absolute after:right-0 after:bottom-0 after:left-[58px] after:h-[0.5px] after:bg-separator")}>
                  <span className="grid size-[30px] shrink-0 place-items-center rounded-xs bg-accent-soft text-accent-text">
                    <n.icon size={16} strokeWidth={2.1} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-body text-fg">{n.title}</span>
                    <span className="block truncate text-footnote text-fg-3">
                      {n.who} · {n.when}
                    </span>
                  </span>
                </li>
              ))}
            </Section>
          </div>
        </div>
      )}
    </div>
  );
}
