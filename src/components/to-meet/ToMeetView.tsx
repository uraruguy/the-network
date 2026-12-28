"use client";
import { CalendarDays, ChevronRight, Plus, UserRoundSearch } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { GlassButton } from "@/components/glass/GlassButton";
import { openQuickAdd } from "@/components/people/QuickAddPersonHost";
import { ListSkeleton, SkeletonRegion } from "@/components/skeletons/parts";
import { Section } from "@/components/today/Section";
import { Avatar } from "@/components/glass/Avatar";
import { EmptyState } from "@/components/ui/EmptyState";
import { ListRow } from "@/components/ui/ListRow";
import { ToggleChip } from "@/components/ui/ToggleChip";
import { citiesOf } from "@/lib/filters/people-filters";
import type { Step } from "@/lib/lists/plan";
import { useListWrites } from "@/lib/queries/lists";
import { useApproachPlan } from "@/lib/queries/to-meet";
import { flag } from "@/lib/utils";
import { ApproachList } from "./ApproachList";
import { scheduleLabel } from "./labels";
import { NewListButton } from "./ListPicker";
import { ListSheet } from "./ListSheet";
import { PeopleTabs } from "./PeopleTabs";
import { useApproachActions } from "./useApproachActions";

const GROUPS: [Step, string][] = [
  ["today", "Today"],
  ["next", "Next up"],
  ["waiting", "Waiting for a reply"],
  ["planned", "Planned"],
  ["someday", "No date yet"],
];
/** Lists offered from the cities people live in, until there are this many. */
const SUGGESTED_CITIES = 3;

/** Who you want to meet, by list and by when: today's few first. */
export function ToMeetView() {
  const router = useRouter();
  const selectedId = useSearchParams().get("list");
  const { plan, people, lists, today, ready } = useApproachPlan();
  const { actions, sheets } = useApproachActions();
  const writes = useListWrites();
  const [sheet, setSheet] = useState<"new" | "edit" | null>(null);
  // Kept while the sheet slides away.
  const [editing, setEditing] = useState(false);

  const list = lists.find((l) => l.id === selectedId);
  const select = (id: string | null) => router.replace(id ? `/to-meet?list=${id}` : "/to-meet", { scroll: false });
  const openSheet = (which: "new" | "edit") => {
    setEditing(which === "edit");
    setSheet(which);
  };

  const toMeet = useMemo(() => people.filter((p) => p.stage === "to_meet"), [people]);
  const onList = (p: { listIds?: string[] }) => !list || !!p.listIds?.includes(list.id);
  const shown = plan.filter((a) => onList(a.person)).sort((a, b) => (a.date ?? "").localeCompare(b.date ?? ""));
  const planned = new Set(shown.map((a) => a.person.id));
  const known = list ? people.filter((p) => p.stage !== "to_meet" && onList(p) && !planned.has(p.id)) : [];
  const taken = new Set(lists.map((l) => l.name.toLowerCase()));
  const cities = citiesOf(people)
    .filter((c) => !taken.has(c.name.toLowerCase()))
    .slice(0, Math.max(0, SUGGESTED_CITIES - lists.length));
  const add = () => openQuickAdd({ stage: "to_meet", listIds: list ? [list.id] : [] });

  return (
    <>
      <header className="flex h-11 items-center">
        <h1 className="min-w-0 flex-1 truncate text-title1 text-fg sm:text-large-title">
          People
          {toMeet.length > 0 && <span className="ml-2.5 text-title3 font-normal text-fg-3 tabular-nums">{toMeet.length.toLocaleString("en")} to meet</span>}
        </h1>
        <GlassButton variant="plain" size="sm" onClick={add}>
          <Plus size={16} strokeWidth={2.6} aria-hidden /> Add
        </GlassButton>
      </header>
      <PeopleTabs value="to_meet" />

      {!ready ? (
        <SkeletonRegion label="Loading people to meet" className="mt-6">
          <ListSkeleton rows={5} />
        </SkeletonRegion>
      ) : (
        <>
          <div role="toolbar" aria-label="Lists" className="no-scrollbar -mx-[var(--page-px)] mt-3 flex items-center gap-2 overflow-x-auto overscroll-x-contain px-[var(--page-px)] py-1.5">
            {lists.length > 0 && (
              <ToggleChip pressed={!list} onPressedChange={() => select(null)}>
                All
              </ToggleChip>
            )}
            {lists.map((l) => (
              <ToggleChip key={l.id} pressed={l === list} onPressedChange={(on) => select(on ? l.id : null)} icon={l.emoji && <span aria-hidden>{l.emoji}</span>}>
                {l.name}
                <span className="font-normal tabular-nums opacity-70">{people.filter((p) => p.listIds?.includes(l.id)).length}</span>
              </ToggleChip>
            ))}
            {cities.map((c) => (
              <ToggleChip key={c.id} pressed={false} onPressedChange={() => select(writes.create({ name: c.name, emoji: flag(c.countryCode) || null }))} icon={<Plus aria-hidden />}>
                {flag(c.countryCode)} {c.name}
              </ToggleChip>
            ))}
            <NewListButton onClick={() => openSheet("new")} />
          </div>

          {list && (
            <button type="button" onClick={() => openSheet("edit")} className="pressable surface mt-2 flex w-full items-center gap-3 rounded-lg px-4 py-3 text-left">
              <CalendarDays size={20} strokeWidth={2.1} aria-hidden className="shrink-0 text-accent-text" />
              <span className="min-w-0 flex-1 text-subhead text-fg-2">{scheduleLabel(list, today)}</span>
              <span className="flex shrink-0 items-center text-footnote font-semibold text-accent-text">
                Edit <ChevronRight size={16} aria-hidden />
              </span>
            </button>
          )}

          {shown.length + known.length === 0 && (
            <EmptyState
              icon={<UserRoundSearch />}
              title={list ? `No one on ${list.name} yet` : "Who do you want to meet?"}
              description={
                list
                  ? "Add someone you want to meet there, or put people you already know on it."
                  : "Someone you noticed on LinkedIn or X, a friend of a friend. They stay out of your network until you’ve met."
              }
              action={
                <GlassButton variant="primary" onClick={add}>
                  <Plus size={18} strokeWidth={2.6} aria-hidden /> Add someone to meet
                </GlassButton>
              }
            />
          )}
          {GROUPS.map(([step, title]) => {
            const rows = shown.filter((a) => a.step === step);
            return (
              rows.length > 0 && (
                <Section key={step} id={step} title={title} count={rows.length} className="mt-7">
                  <ApproachList rows={rows} today={today} actions={actions} />
                </Section>
              )
            );
          })}
          {known.length > 0 && (
            <Section id="known" title="In your network" count={known.length} className="mt-7">
              <div className="surface overflow-hidden rounded-lg">
                {known.map((p) => (
                  <ListRow key={p.id} leading={<Avatar name={p.displayName} src={p.avatarUrl} size={40} />} label={p.displayName} description={[p.headline, p.company].filter(Boolean).join(" · ") || undefined} href={`/people/${p.id}`} />
                ))}
              </div>
            </Section>
          )}
        </>
      )}

      <ListSheet open={!!sheet} onOpenChange={(open) => !open && setSheet(null)} list={editing ? list : undefined} onCreated={select} onDeleted={() => select(null)} />
      {sheets}
    </>
  );
}
