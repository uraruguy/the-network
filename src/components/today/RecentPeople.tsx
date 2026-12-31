"use client";
import Link from "next/link";
import type { CSSProperties } from "react";
import { Avatar } from "@/components/glass/Avatar";
import { AvatarTransition, NAV_FORWARD } from "@/components/shell/transitions";
import { Skeleton } from "@/components/ui/Skeleton";
import { useNow } from "@/lib/clock";
import { formatRelative } from "@/lib/format";
import { useLoad } from "@/lib/offline/useLoad";
import { recentPeople, useRecentIds } from "@/lib/people/recent";
import { useIntentPrefetch } from "@/lib/queries/intent-prefetch";
import { useEveryone } from "@/lib/queries/people";
import type { PersonIndexRow } from "@/lib/queries/types";
import { flag } from "@/lib/utils";
import { shortNames } from "./today-data";

const COUNT = 8;

/** One tap to whoever you had open last. */
export function RecentPeople() {
  const index = useEveryone();
  const opened = useRecentIds();
  const { ready, failed } = useLoad(index);
  const people = ready ? recentPeople(index.data ?? [], opened, COUNT) : [];
  const names = shortNames(people.map((p) => p.displayName));
  if (failed || (ready && !people.length)) return null;
  return (
    <nav aria-label="Recent people" className="no-scrollbar -mx-[var(--page-px)] mt-5 flex gap-1 overflow-x-auto px-[calc(var(--page-px)-6px)] pb-1 lg:mx-0 lg:justify-center lg:overflow-visible lg:px-0">
      {ready ? people.map((p, i) => <Recent key={p.id} person={p} name={names[i]!} i={i} />) : <RecentSkeleton />}
    </nav>
  );
}

function Recent({ person: p, name, i }: { person: PersonIndexRow; name: string; i: number }) {
  const href = `/people/${p.id}`;
  const prefetch = useIntentPrefetch(href, { personId: p.id });
  return (
    <Link href={href} prefetch transitionTypes={NAV_FORWARD} {...prefetch} className="recent group" style={{ "--i": i } as CSSProperties}>
      <span className="recent-avatar rounded-full">
        <AvatarTransition personId={p.id}>
          <Avatar name={p.displayName} src={p.avatarUrl} size={58} />
        </AvatarTransition>
      </span>
      <span className="w-full truncate text-center text-caption font-medium text-fg-2 group-hover:text-fg">{name}</span>
      <Card person={p} />
    </Link>
  );
}

/** Who that is, on hover. */
function Card({ person: p }: { person: PersonIndexRow }) {
  const now = useNow();
  const work = [p.headline, p.company].filter(Boolean).join(", ");
  return (
    <span aria-hidden className="recent-card glass-thick rounded-md elevation-e3">
      <span className="block truncate text-subhead font-semibold text-fg">{p.displayName}</span>
      {work && <span className="block truncate text-footnote text-fg-2">{work}</span>}
      <span className="block truncate text-footnote text-fg-3">
        {[p.homeLocation && `${flag(p.homeLocation.countryCode)} ${p.homeLocation.name}`, p.lastInteractionAt && `in touch ${formatRelative(p.lastInteractionAt, now)}`].filter(Boolean).join(" · ") || "Nothing logged yet"}
      </span>
    </span>
  );
}

function RecentSkeleton() {
  return Array.from({ length: COUNT }, (_, i) => (
    <span key={i} aria-hidden className="recent">
      <Skeleton className="size-[58px] rounded-full" />
      <Skeleton className="my-1 h-2 w-9 rounded-full" />
    </span>
  ));
}
