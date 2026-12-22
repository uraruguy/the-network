import { ArrowUpDown, CircleCheck, Globe2 } from "lucide-react";
import { Avatar } from "../../kit/Avatar";
import type { Person } from "../../data/demo";
import { FilterPill, Highlight, SearchField, WARMTH_COLOR } from "./parts";
import { matching } from "./people-data";

/** PersonRow at desktop width: name and work, the city in a column of its own, last contact. */
function Row({ p, q, last }: { p: Person; q: string; last: boolean }) {
  return (
    <div className="relative flex h-16 items-center pr-4 pl-3.5">
      <Avatar name={p.name} size={44} />
      <span className="absolute size-3 rounded-full border-2" style={{ top: 41, left: 46, borderColor: "var(--surface-1)", background: WARMTH_COLOR[p.warmth] }} />
      <span className="ml-3 min-w-0 flex-1">
        <span className="block text-headline text-fg">
          <Highlight text={p.name} q={q} />
        </span>
        <span className="mt-px block text-subhead text-fg-3">
          <Highlight text={[p.role, p.company].filter(Boolean).join(", ")} q={q} />
        </span>
      </span>
      <span className="absolute text-subhead text-fg-3" style={{ left: "60%" }}>
        {p.flag}
        {"\u2002"}
        <Highlight text={p.city ?? ""} q={q} />
      </span>
      <span className="text-footnote text-fg-3 tabular-nums">{p.last}</span>
      {!last && <span className="absolute right-0 bottom-0 left-[70px] h-[0.5px] bg-separator" />}
    </div>
  );
}

/** Desktop People (PeopleList), filtered to `query` as "See all" opens it. `appear` staggers the rows in. */
export function PeoplePage({ query, total, appear }: { query: string; total: number; appear: number }) {
  const rows = matching(query);
  return (
    <div className="mx-auto" style={{ maxWidth: 1100, padding: "32px 40px" }}>
      <header className="flex h-11 items-center">
        <h1 className="text-large-title text-fg">
          People
          <span className="ml-2.5 text-title3 font-normal text-fg-3 tabular-nums">
            {rows.length} of {total}
          </span>
        </h1>
        <span className="ml-auto flex text-fg-3 [&>span]:grid [&>span]:size-11 [&>span]:place-items-center">
          <span>
            <Globe2 size={20} strokeWidth={2.1} />
          </span>
          <span>
            <CircleCheck size={20} strokeWidth={2.1} />
          </span>
        </span>
      </header>
      <div className="py-2">
        <div className="flex items-center gap-1">
          <SearchField value={query} placeholder="Name, company, city" />
          <span className="inline-flex h-11 shrink-0 items-center gap-1.5 px-3 text-subhead font-medium text-fg-2">
            <ArrowUpDown size={18} strokeWidth={2} /> Recent
          </span>
        </div>
        <div className="flex gap-1.5 pt-2">
          {["Category", "Warmth", "Activities", "Tags", "City"].map((f) => (
            <FilterPill key={f} label={f} />
          ))}
        </div>
      </div>
      <div className="surface mt-2 overflow-hidden rounded-lg">
        {rows.map((p, i) => {
          const a = Math.min(1, Math.max(0, appear * 2 - i * 0.15));
          return (
            <div key={p.name} style={{ opacity: a, transform: `translateY(${(1 - a) * 12}px)` }}>
              <Row p={p} q={query} last={i === rows.length - 1} />
            </div>
          );
        })}
      </div>
      <section className="mt-7">
        <h2 className="mb-2 px-1 text-headline text-fg">In notes</h2>
        <div className="surface flex items-center gap-3 rounded-lg px-4 py-2.5">
          <Avatar name="Anna Kowalska" size={32} />
          <span className="min-w-0">
            <span className="block text-subhead font-medium text-fg">
              Anna Kowalska · Web Summit <Highlight text="Lisbon" q={query} />, day 2
            </span>
            <span className="block truncate text-footnote text-fg-3">Met Anna Kowalska, product designer at Figma. Climbs on Thursdays.</span>
          </span>
        </div>
      </section>
    </div>
  );
}
