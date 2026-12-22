"use client";
import { Check } from "lucide-react";
import { memo } from "react";
import { Avatar } from "@/components/glass/Avatar";
import { AvatarTransition } from "@/components/shell/transitions";
import { Highlight } from "@/components/ui/Highlight";
import type { PeopleRow } from "@/lib/filters/people-filters";
import { toDate } from "@/lib/format";
import { cn, flag, WARMTH_META } from "@/lib/utils";

/** Fixed row height (px): the virtualizer and people.css rely on it. */
export const PERSON_ROW_HEIGHT = 64;

export type RowDetail = "last" | "followup" | "added";

export type PersonRowProps = {
  p: PeopleRow;
  now: number;
  /** Right-hand detail: time since the last interaction, the next follow-up, or when they were added. */
  detail: RowDetail;
  /** Letters matching this are picked out. */
  query: string;
  /** Select mode: a checkbox instead of a link. */
  selecting: boolean;
  selected: boolean;
  /** Opened last from this list: tinted, so you see where you were, and its avatar morphs to and from the profile. */
  opened: boolean;
  /** Just came back from their profile: a short glow on top of the tint. */
  returning: boolean;
};

const DAY = 86_400_000;

/** "now", "5m", "3h", "Yesterday", "4d", "3w", "5mo", "2y" — compact like Mail. */
export function compactAgo(date: Date, now: number): string {
  const diff = Math.max(0, now - date.getTime());
  const min = diff / 60_000;
  if (min < 1) return "now";
  if (min < 60) return `${Math.floor(min)}m`;
  if (min < 60 * 24) return `${Math.floor(min / 60)}h`;
  const days = Math.floor(diff / DAY);
  if (days < 2) return "Yesterday";
  if (days < 7) return `${days}d`;
  if (days < 30) return `${Math.floor(days / 7)}w`;
  if (days < 365) return `${Math.floor(days / 30)}mo`;
  return `${Math.floor(days / 365)}y`;
}

const startOfDay = (t: number) => new Date(t).setHours(0, 0, 0, 0);

/** "Today", "Tomorrow", "in 3d", "in 2w", "2d overdue" for a follow-up date. */
export function compactDue(date: Date, now: number): string {
  const days = Math.round((startOfDay(date.getTime()) - startOfDay(now)) / DAY);
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days < 0) return `${-days}d overdue`;
  if (days < 14) return `in ${days}d`;
  if (days < 60) return `in ${Math.round(days / 7)}w`;
  return `in ${Math.round(days / 30)}mo`;
}

/**
 * One person: avatar with their warmth, name, "Role, Company · City" (the city is its own column
 * on wide screens) and one time. Presentation only: the list handles every row's events through
 * `data-person-id`, so a row costs no hooks and re-renders only when what it shows changes.
 */
export const PersonRow = memo(function PersonRow({ p, now, detail, query, selecting, selected, opened, returning }: PersonRowProps) {
  const work = [p.headline, p.company].filter(Boolean).join(", ");
  const city = p.homeLocation;
  const when = toDate(detail === "followup" ? p.nextFollowupAt : detail === "added" ? p.createdAt : p.lastInteractionAt);
  const warmth = WARMTH_META[p.warmth];
  // Keyed by photo: a recycled <img> would show the previous face until the next one loads.
  const avatar = <Avatar key={p.avatarUrl} name={p.displayName} src={p.avatarUrl} size={44} />;
  const text = (s: string) => (query ? <Highlight text={s} query={query} /> : s);
  const content = (
    <>
      {selecting && <CheckCircle on={selected} />}
      <span aria-hidden className="person-avatar">
        {opened && !selecting ? <AvatarTransition personId={p.id}>{avatar}</AvatarTransition> : avatar}
      </span>
      <span role="img" aria-label={warmth.label} title={warmth.label} className="person-warmth" style={{ background: warmth.color }} />
      <span className="person-name">{text(p.displayName)}</span>
      {(work || city) && (
        <span className="person-sub">
          {text(work)}
          {city && (
            <span className="person-city" data-flag={flag(city.countryCode)}>
              {text(city.name)}
            </span>
          )}
        </span>
      )}
      {when && (
        <time dateTime={when.toISOString()} suppressHydrationWarning className={cn("person-time", detail === "followup" && when.getTime() < startOfDay(now) && "text-danger")}>
          {detail === "added" && <span className="sr-only">Added </span>}
          {(detail === "followup" ? compactDue : compactAgo)(when, now)}
        </time>
      )}
    </>
  );
  const shared = {
    "data-person-id": p.id,
    "data-line": work ? undefined : city ? "city" : "none",
    className: "person-row",
  };

  return selecting ? (
    <button type="button" role="checkbox" aria-checked={selected} aria-label={p.displayName} {...shared}>
      {content}
    </button>
  ) : (
    <a href={`/people/${p.id}`} aria-current={opened || undefined} data-returning={returning ? "" : undefined} draggable={false} {...shared}>
      {content}
    </a>
  );
});

/** Select mode's leading check (also on Recently deleted). */
export function CheckCircle({ on }: { on: boolean }) {
  return (
    <span aria-hidden className="person-check" data-on={on ? "" : undefined}>
      {on && <Check size={14} strokeWidth={3} />}
    </span>
  );
}
