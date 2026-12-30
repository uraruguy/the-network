"use client";
import "./people.css";
import { ArchiveRestore, ChevronRight, CircleCheck, SearchX, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, useSyncExternalStore } from "react";
import { Avatar } from "@/components/glass/Avatar";
import { GlassButton } from "@/components/glass/GlassButton";
import { PageHeader } from "@/components/shell/PageHeader";
import { ListSkeleton, SkeletonRegion } from "@/components/skeletons";
import { EmptyState } from "@/components/ui/EmptyState";
import { IconButton } from "@/components/ui/IconButton";
import { SearchField } from "@/components/ui/SearchField";
import { toast } from "@/components/ui/Toast";
import { useNow } from "@/lib/clock";
import type { DeletedPerson } from "@/lib/data/people";
import { formatRelative } from "@/lib/format";
import { listReturnHref } from "@/lib/people/list-memory";
import { useDeletedPeople, usePersonWrites } from "@/lib/queries/people";
import { fold as foldText } from "@/lib/text";
import { cn } from "@/lib/utils";
import { useFold } from "./list/useFold";
import { useSelectMode } from "./list/useSelectMode";
import { CheckCircle } from "./PersonRow";
import { SelectionBar } from "./SelectionBar";

const noSubscribe = () => () => {};

/** Search shows up once the list is long enough to need it. */
const SEARCH_FROM = 12;

/**
 * Recently deleted: everyone removed from the network, newest first, with their notes and
 * follow-ups intact. Restore one (the row's button) or many (Select). Nothing here expires.
 * Merged duplicates are listed for transparency but point to the person they went into.
 */
export function DeletedPeople() {
  const router = useRouter();
  const now = useNow();
  const deleted = useDeletedPeople();
  const writes = usePersonWrites();
  // The list you came from (its filters); "/people" on the server, read after hydration.
  const backHref = useSyncExternalStore(noSubscribe, listReturnHref, () => "/people");
  const [q, setQ] = useState("");
  const { leaving, fold } = useFold();

  const all = useMemo(() => deleted.data ?? [], [deleted.data]);
  const rows = useMemo(() => {
    const needle = foldText(q.trim());
    return needle ? all.filter((p) => foldText([p.displayName, p.headline, p.company].filter(Boolean).join(" ")).includes(needle)) : all;
  }, [all, q]);
  const restorable = useMemo(() => rows.filter((p) => !p.mergedInto).map((p) => p.id), [rows]);
  const select = useSelectMode(restorable);
  const chosen = useMemo(() => all.filter((p) => select.selected.has(p.id) && !p.mergedInto), [all, select.selected]);

  // A failed restore puts the row back; the mutation's own toast explains it.
  const restoreOne = async (p: DeletedPerson) => {
    try {
      await fold([p.id], () => writes.restore(p.id));
      toast({ title: `${p.displayName} restored`, action: { label: "Open", onClick: () => router.push(`/people/${p.id}`) } });
    } catch {}
  };
  const restoreChosen = async () => {
    const people = chosen;
    const ids = people.map((p) => p.id);
    select.exit();
    try {
      const back = await fold(ids, () => writes.restoreMany(ids));
      const n = back.length || ids.length;
      toast({ title: n === 1 ? `${people[0]!.displayName} restored` : `${n.toLocaleString("en")} people restored` });
    } catch {}
  };

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        back={{ href: backHref, label: "People" }}
        title="Recently deleted"
        subtitle="Everyone you remove, with their notes and follow-ups. Restore them anytime."
        actions={
          select.selecting ? (
            <GlassButton variant="plain" onClick={select.exit}>
              Done
            </GlassButton>
          ) : (
            restorable.length > 1 && <IconButton variant="plain" size="lg" label="Select people" title="Select" icon={<CircleCheck strokeWidth={2.1} />} onClick={select.start} />
          )
        }
      />

      {all.length >= SEARCH_FROM && <SearchField size="lg" value={q} onChange={setQ} placeholder="Search deleted people" className="mb-3" />}

      {deleted.isPending ? (
        <SkeletonRegion>
          <ListSkeleton rows={4} />
        </SkeletonRegion>
      ) : deleted.isError && !all.length ? (
        <EmptyState
          icon={<SearchX />}
          title="Couldn’t load deleted people"
          description="Check your connection and try again."
          action={
            <GlassButton variant="soft" loading={deleted.isFetching} onClick={() => deleted.refetch()}>
              Try again
            </GlassButton>
          }
        />
      ) : !all.length ? (
        <EmptyState icon={<Trash2 />} title="Nothing deleted" description="People you remove land here, so you can bring them back anytime." />
      ) : !rows.length ? (
        <EmptyState compact icon={<SearchX />} title={`No one matches “${q.trim()}”`} />
      ) : (
        <ul aria-label="Recently deleted people" className="surface overflow-hidden rounded-lg">
          {rows.map((p) => (
            <li key={p.id} className="fold-row group/item" data-leaving={leaving.has(p.id) ? "" : undefined}>
              <DeletedRow
                p={p}
                now={now}
                selecting={select.selecting}
                selected={select.selected.has(p.id)}
                onToggle={(range) => select.toggle(p.id, range)}
                onRestore={() => void restoreOne(p)}
                onOpenMerged={(id) => router.push(`/people/${id}`)}
              />
            </li>
          ))}
        </ul>
      )}

      {select.selecting && (
        <SelectionBar
          count={chosen.length}
          label="people"
          allSelected={select.allSelected}
          onAll={select.all}
          onNone={select.none}
          actionLabel="Restore"
          actionIcon={<ArchiveRestore size={17} strokeWidth={2.2} aria-hidden />}
          variant="primary"
          onAction={() => void restoreChosen()}
          onCancel={select.exit}
        />
      )}
    </div>
  );
}

function DeletedRow({
  p,
  now,
  selecting,
  selected,
  onToggle,
  onRestore,
  onOpenMerged,
}: {
  p: DeletedPerson;
  now: number;
  selecting: boolean;
  selected: boolean;
  onToggle: (range: boolean) => void;
  onRestore: () => void;
  onOpenMerged: (id: string) => void;
}) {
  const work = [p.headline, p.company].filter(Boolean).join(", ");
  const sub = p.mergedInto ? `Merged into ${p.mergedInto.displayName}` : [`Removed ${formatRelative(p.deletedAt, now)}`, p.notesCount && `${p.notesCount} ${p.notesCount === 1 ? "note" : "notes"}`, work].filter(Boolean).join(" · ");
  const rowClass = cn(
    "relative flex h-16 w-full items-center gap-3 pr-4 pl-3.5 text-left",
    "after:absolute after:right-0 after:bottom-0 after:left-[70px] after:h-[0.5px] after:bg-separator group-last/item:after:hidden",
  );
  const body = (
    <>
      <Avatar name={p.displayName} src={p.avatarUrl} size={44} className={cn("transition-[filter,opacity] duration-200", !selected && "opacity-70 grayscale-[50%]")} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-headline text-fg">{p.displayName}</span>
        <span className="mt-px block truncate text-subhead text-fg-3">{sub}</span>
      </span>
    </>
  );

  if (selecting && !p.mergedInto)
    return (
      <button
        type="button"
        role="checkbox"
        aria-checked={selected}
        aria-label={p.displayName}
        onClick={(e) => onToggle(e.shiftKey)}
        className={cn(rowClass, "transition-colors duration-150 outline-none select-none focus-visible:bg-fill-2 active:bg-fill-2", selected ? "bg-accent-soft" : "[@media(hover:hover)]:hover:bg-fill-1")}
      >
        <CheckCircle on={selected} />
        {body}
      </button>
    );

  return (
    <div className={rowClass}>
      {body}
      {p.mergedInto ? (
        <IconButton variant="plain" label={`Open ${p.mergedInto.displayName}`} icon={<ChevronRight strokeWidth={2.4} />} onClick={() => onOpenMerged(p.mergedInto!.id)} className="-mr-2" />
      ) : (
        !selecting && (
          <GlassButton variant="soft" size="sm" onClick={onRestore} aria-label={`Restore ${p.displayName}`}>
            Restore
          </GlassButton>
        )
      )}
    </div>
  );
}
