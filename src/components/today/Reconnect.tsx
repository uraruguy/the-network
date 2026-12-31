"use client";
import Link from "next/link";
import { useMemo } from "react";
import { Avatar } from "@/components/glass/Avatar";
import { ListSkeleton } from "@/components/skeletons/parts";
import { NAV_FORWARD, TAB } from "@/components/shell/transitions";
import { useNow } from "@/lib/clock";
import { useLoad } from "@/lib/offline/useLoad";
import { useIntentPrefetch } from "@/lib/queries/intent-prefetch";
import { usePeopleIndex } from "@/lib/queries/people";
import type { PersonIndexRow } from "@/lib/queries/types";
import { WARMTH_META } from "@/lib/utils";
import { Section } from "./Section";
import { reconnectCandidates, silenceLabel } from "./today-data";

const COUNT = 5;

/**
 * Nudges: inner-circle and active people with no logged interaction for 60+ days, from the
 * cached people index (instant, offline). Hidden when there's nobody to nudge.
 */
export function Reconnect() {
  const now = useNow();
  const index = usePeopleIndex();
  const { ready, failed } = useLoad(index);
  const data = ready ? index.data : undefined;
  const people = useMemo(() => (data ? reconnectCandidates(data, now, COUNT) : []), [data, now]);
  if (failed || (ready && !people.length)) return null;

  return (
    <Section
      id="reconnect"
      title="Reconnect"
      action={
        <Link href="/people?w=inner,active" transitionTypes={TAB} className="font-medium text-accent-text">
          See all
        </Link>
      }
    >
      {ready ? (
        <ul className="surface overflow-hidden rounded-lg">
          {people.map((p) => (
            <Nudge key={p.id} person={p} now={now} />
          ))}
        </ul>
      ) : (
        <div className="ui-skeleton-reveal" role="status" aria-label="Loading">
          <ListSkeleton rows={COUNT} />
        </div>
      )}
    </Section>
  );
}

function Nudge({ person: p, now }: { person: PersonIndexRow; now: number }) {
  const silence = silenceLabel(p.lastInteractionAt, now);
  const href = `/people/${p.id}`;
  const prefetch = useIntentPrefetch(href, { personId: p.id });
  return (
    <li>
      <Link
        href={href}
        prefetch
        transitionTypes={NAV_FORWARD}
        {...prefetch}
        className="flex min-h-14 items-center gap-3 px-4 py-2 outline-none transition-colors duration-150 focus-visible:bg-fill-1 active:bg-fill-2 [@media(hover:hover)]:hover:bg-fill-1"
      >
        <Avatar name={p.displayName} src={p.avatarUrl} size={36} />
        <span className="min-w-0 flex-1 truncate text-body text-fg">{p.displayName}</span>
        <span className="flex shrink-0 items-center gap-1.5 text-footnote text-fg-3">
          {silence ? `${silence} ago` : "Nothing yet"}
          <span role="img" aria-label={WARMTH_META[p.warmth].label} className="size-2 rounded-full" style={{ background: WARMTH_META[p.warmth].color }} />
        </span>
      </Link>
    </li>
  );
}
