"use client";
import { CalendarClock, HandshakeIcon, LayoutList, MoreHorizontal, Send } from "lucide-react";
import Link from "next/link";
import { Avatar } from "@/components/glass/Avatar";
import { GlassButton } from "@/components/glass/GlassButton";
import { DeferredMenu } from "@/components/people/profile/deferred";
import { NAV_FORWARD } from "@/components/shell/transitions";
import { IconButton } from "@/components/ui/IconButton";
import { useIntentPrefetch } from "@/lib/queries/intent-prefetch";
import type { PlannedPerson } from "@/lib/queries/to-meet";
import { cn } from "@/lib/utils";
import { stepLabel } from "./labels";
import type { ApproachActions } from "./useApproachActions";

/** People to approach, each with why, when, and the next step one tap away. */
export function ApproachList({ rows, today, actions }: { rows: readonly PlannedPerson[]; today: string; actions: ApproachActions }) {
  return (
    <ul className="surface overflow-hidden rounded-lg">
      {rows.map((a) => (
        <li key={a.person.id} className="relative before:absolute before:top-0 before:right-0 before:left-[68px] before:h-[0.5px] before:bg-separator first:before:hidden">
          <ApproachRow a={a} today={today} actions={actions} />
        </li>
      ))}
    </ul>
  );
}

function ApproachRow({ a, today, actions }: { a: PlannedPerson; today: string; actions: ApproachActions }) {
  const { person: p, step } = a;
  const known = p.stage !== "to_meet";
  const href = `/people/${p.id}`;
  const prefetch = useIntentPrefetch(href, { personId: p.id });
  const work = [p.headline, p.company].filter(Boolean).join(" · ");
  const waiting = step === "waiting";
  const prominent = waiting || step === "today";
  const approach = { label: known ? "In touch" : "Approached", icon: <Send />, onSelect: () => actions.approach(p) };
  const met = { label: "We met", icon: <HandshakeIcon />, onSelect: () => actions.meet(p) };
  const main = waiting ? met : approach;
  return (
    <div className="relative grid grid-cols-[40px_minmax(0,1fr)_auto] items-center gap-x-3 py-3 pr-2 pl-4 sm:grid-cols-[40px_minmax(0,1fr)_auto_auto] [@media(hover:hover)]:hover:bg-fill-1">
      <span className="self-start pt-0.5">
        <Avatar name={p.displayName} src={p.avatarUrl} size={40} />
      </span>
      <Link href={href} prefetch transitionTypes={NAV_FORWARD} {...prefetch} className="min-w-0 outline-none after:absolute after:inset-0 focus-visible:after:bg-fill-1">
        <span className="block truncate text-headline text-fg">{p.displayName}</span>
        {(p.meetReason || work) && <span className="line-clamp-2 text-subhead text-fg-2">{p.meetReason || work}</span>}
        <span className="block truncate text-footnote text-fg-3">{[stepLabel(a, today), known ? "In your network" : p.meetReason ? work : ""].filter(Boolean).join(" · ")}</span>
      </Link>
      <GlassButton
        variant={prominent ? "soft" : "ghost"}
        size="sm"
        onClick={main.onSelect}
        aria-label={`${main.label}: ${p.displayName}`}
        className={cn("z-[1] max-sm:col-start-2 max-sm:row-start-2 max-sm:mt-2 max-sm:justify-self-start sm:col-start-3", !prominent && "max-sm:hidden")}
      >
        {main.label}
      </GlassButton>
      <span className="z-[1] col-start-3 row-start-1 sm:col-start-4">
        <DeferredMenu
          title={p.displayName}
          items={[
            approach,
            ...(known ? [] : [met]),
            "separator",
            { label: "Set a date", icon: <CalendarClock />, onSelect: () => actions.date(p) },
            { label: "Lists", icon: <LayoutList />, onSelect: () => actions.lists(p) },
          ]}
          trigger={<IconButton label={`More for ${p.displayName}`} variant="plain" icon={<MoreHorizontal strokeWidth={2.2} />} />}
        />
      </span>
    </div>
  );
}
