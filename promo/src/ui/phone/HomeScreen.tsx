import { ArrowRight, Search, UserPlus, X } from "lucide-react";
import type { ReactNode } from "react";
import { DUE, OWNER, PEOPLE, STATS, THIS_WEEK, TODAY_LABEL, type FollowUp, type Person } from "../../data/demo";
import { Avatar } from "../../kit/Avatar";
import { clamp01, mix } from "../../kit/motion";
import { AppBg, Caret, CheckCircle, SAT, Screen, UndoToast } from "./parts";

const GREETING_H = 100;
const ROW_H = 52;
const MAX_PEOPLE = 6;
/** This week holds only John's rematch, so the undo toast above the tab bar floats over empty canvas. */
const WEEK = THIS_WEEK.filter((f) => f.name === "John Doe");
const RECENT = ["Janez Novak", "Petra Kovač", "Hanako Yamada", "Raj Kumar", "Juan Pérez", "Kenji Sato"];

/** Accent-insensitive fold, one output char per input char (so match indices map back). */
const fold = (s: string) => [...s].map((c) => c.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()[0] ?? c).join("");
/** "3w" → days, for the search's most-recent-first order. */
const days = (p: Person) => parseInt(p.last ?? "9") * ({ h: 0.04, w: 7, o: 30, y: 365 }[p.last?.at(-1) ?? "y"] ?? 365);
const SEARCHABLE = [...PEOPLE, { name: "John Doe", role: "Software engineer", company: "Bolt", city: "Ljubljana", flag: "🇸🇮", warmth: "inner", last: "3w" } satisfies Person].sort((a, b) => days(a) - days(b));
const search = (q: string) => SEARCHABLE.filter((p) => ` ${fold(p.name)}`.includes(` ${fold(q)}`));
/** "See all": how many the full network has for the first letters. */
const TOTAL: Record<string, number> = { j: 41, jo: 14 };

type HomeProps = {
  /** People in the network, and whether Anna is the latest one opened. */
  people?: number;
  added?: boolean;
  /** 0→1: Hanako's follow-up checkbox pops. */
  done?: number;
  /** 0→1: Hanako's row folds away (and the counters drop by one). */
  fold?: number;
  /** 0→1: the undo toast rises. */
  toast?: number;
  query?: string;
  frame?: number;
  /** 0→1: the search field is focused. */
  focused?: number;
  /** 0→1: the greeting folds away and the results rise in. */
  searching?: number;
  /** The previous query and 0→1 progress of the results' height from it to `query`. */
  prevQuery?: string;
  k?: number;
};

/** Home on a phone (TodayView: HomeHero, PeopleSearch, RecentPeople, FollowUps). */
export function HomeScreen({ people = STATS.people, added = false, done = 0, fold: folding = 0, toast = 0, query = "", frame = 0, focused = 0, searching = 0, prevQuery = "", k = 1 }: HomeProps) {
  const due = DUE.length - (folding > 0.5 ? 1 : 0);
  const recent = added ? ["Anna Kowalska", ...RECENT] : RECENT;
  return (
    <Screen>
      <AppBg />
      <div className="absolute inset-x-0 top-0 px-4" style={{ paddingTop: SAT + 12 }}>
        <div style={{ height: GREETING_H * (1 - searching), opacity: 1 - clamp01(searching * 2.2), overflow: searching > 0 ? "hidden" : undefined }}>
          <header className="flex items-start justify-between gap-3">
            <div>
              <p className="text-subhead text-fg-3">{TODAY_LABEL}</p>
              <h1 className="mt-0.5 text-title1 text-fg">Good afternoon, {OWNER}</h1>
              <p className="mt-1 text-subhead text-fg-2 tabular-nums">
                {people} people · {STATS.cities} cities · <span className="font-medium text-accent-text">{due} due</span>
              </p>
            </div>
            <span className="mt-1 rounded-full">
              <Avatar name={OWNER} size={40} />
            </span>
          </header>
        </div>

        <div
          className="surface elevation-e2 flex h-[58px] items-center gap-3 rounded-lg pr-4 pl-[18px]"
          style={focused ? { borderColor: `color-mix(in oklab, var(--accent) ${focused * 100}%, var(--hairline))`, boxShadow: `0 0 0 ${4 * focused}px var(--accent-soft), var(--shadow-e2)` } : undefined}
        >
          <Search size={21} strokeWidth={2.2} className="shrink-0 text-fg-3" />
          <span className="relative h-7 flex-1 text-title3 leading-7 font-normal text-fg">
            {query}
            <Caret frame={frame} visible={focused > 0.4} height={23} />
            {!query && <span className="absolute top-0 left-0 text-fg-3">Search people</span>}
          </span>
          {query && (
            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-fill-3 text-fg-2">
              <X size={14} strokeWidth={2.8} />
            </span>
          )}
        </div>

        {query ? <Results q={query} prev={prevQuery} k={k} enter={searching} /> : <Idle recent={recent} due={due} added={added} done={done} fold={folding} />}
      </div>
      {toast > 0 && <UndoToast t={toast} title="Done" who="Hanako Yamada" description="Send her the deck from Tuesday" />}
    </Screen>
  );
}

function Idle({ recent, due, added, done, fold: f }: { recent: string[]; due: number; added: boolean; done: number; fold: number }) {
  return (
    <>
      <nav className="-mx-4 mt-5 flex gap-1 overflow-hidden px-2.5 pb-1">
        {recent.map((n) => (
          <span key={n} className="flex w-[74px] shrink-0 flex-col items-center gap-[7px] py-1.5">
            <Avatar name={n} size={58} />
            <span className="w-full truncate text-center text-caption font-medium text-fg-2">{n.split(" ")[0]}</span>
          </span>
        ))}
      </nav>
      <Section title="Due" count={due}>
        {(added ? DUE.slice(1) : DUE).map((r, i) => (
          <Row key={r.name} f={r} line={i === 0 ? 0 : !added && i === 1 ? 1 - f : 1} done={!added && i === 0 ? done : 0} fold={!added && i === 0 ? f : 0} />
        ))}
      </Section>
      <Section title="This week" count={WEEK.length}>
        {WEEK.map((r, i) => (
          <Row key={r.name} f={r} line={Math.min(i, 1)} upcoming />
        ))}
      </Section>
    </>
  );
}

function Section({ title, count, children }: { title: string; count: number; children: ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="mb-2.5 flex items-baseline gap-2 px-1 text-title3 text-fg">
        {title}
        <span className="text-subhead font-medium text-fg-3 tabular-nums">{count}</span>
      </h2>
      <ul className="surface overflow-hidden rounded-lg">{children}</ul>
    </section>
  );
}

function Row({ f, line, done = 0, fold: t = 0, upcoming }: { f: FollowUp; line: number; done?: number; fold?: number; upcoming?: boolean }) {
  return (
    <li className="relative overflow-hidden" style={{ height: 64 * (1 - t), opacity: 1 - 0.5 * clamp01((t - 0.4) / 0.6) }}>
      <span className="absolute top-0 right-0 left-[108px] h-[0.5px] bg-separator" style={{ opacity: line }} />
      <div className="flex min-h-[64px] items-center pr-4 pl-1.5">
        <CheckCircle t={done} />
        <span className="flex min-w-0 flex-1 items-center gap-3 self-stretch py-2.5">
          <Avatar name={f.name} size={40} />
          <span className="min-w-0 flex-1" style={{ opacity: 1 - 0.5 * clamp01(done * 2) }}>
            <span className="flex items-baseline gap-2">
              <span className="min-w-0 flex-1 truncate text-headline text-fg">{f.name}</span>
              <span className={`shrink-0 text-footnote ${upcoming ? "text-fg-3" : "text-accent-text"}`}>{f.when}</span>
            </span>
            <span className="block truncate text-subhead text-fg-2">{f.text}</span>
          </span>
        </span>
      </div>
    </li>
  );
}

const rowsFor = (q: string) => (q ? Math.min(search(q).length, MAX_PEOPLE) + (TOTAL[q] ? 1 : 0) + 1 : 0);

function Results({ q, prev, k, enter }: { q: string; prev: string; k: number; enter: number }) {
  const h = 12 + ROW_H * mix(rowsFor(prev || q), rowsFor(q), k);
  return (
    <div className="surface elevation-e3 mt-2.5 overflow-hidden rounded-lg" style={{ height: h, opacity: clamp01(enter * 2.5), transform: `translateY(${(1 - enter) * 14}px)` }}>
      <div className="relative p-1.5">
        <span className="absolute inset-x-1.5 top-1.5 rounded-md bg-accent-soft" style={{ height: ROW_H }} />
        {search(q)
          .slice(0, MAX_PEOPLE)
          .map((p) => (
            <ResultRow key={p.name}>
              <Avatar name={p.name} size={40} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-body text-fg">
                  <span className="font-semibold text-accent-text">{p.name.slice(0, q.length)}</span>
                  {p.name.slice(q.length)}
                </span>
                <span className="block truncate text-footnote text-fg-3">{[p.role, p.company, p.city].filter(Boolean).join(" · ")}</span>
              </span>
              <span>{p.flag}</span>
            </ResultRow>
          ))}
        {TOTAL[q] && (
          <ResultRow>
            <Glyph icon={<ArrowRight size={18} />} />
            <span className="text-body text-fg-2">See all {TOTAL[q]} people</span>
          </ResultRow>
        )}
        <ResultRow>
          <Glyph icon={<UserPlus size={18} />} />
          <span className="text-body text-fg-2">
            Add <span className="font-semibold text-fg">{q}</span>
          </span>
        </ResultRow>
      </div>
    </div>
  );
}

const ResultRow = ({ children }: { children: ReactNode }) => <div className="relative flex h-13 items-center gap-3 rounded-md px-3 py-1.5">{children}</div>;
const Glyph = ({ icon }: { icon: ReactNode }) => <span className="grid size-10 shrink-0 place-items-center rounded-full bg-fill-1 text-fg-3">{icon}</span>;
