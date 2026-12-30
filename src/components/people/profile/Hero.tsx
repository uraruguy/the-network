"use client";
import Link from "next/link";
import type { CSSProperties, Ref } from "react";
import { Avatar } from "@/components/glass/Avatar";
import { Chip } from "@/components/glass/Chip";
import { AvatarTransition } from "@/components/shell/transitions";
import { listLabel } from "@/components/to-meet/labels";
import type { Stage } from "@/lib/constants";
import { paletteFor } from "@/lib/constants/palette";
import { useLists } from "@/lib/queries/lists";
import type { Category, IndexLocation, PersonIndexRow } from "@/lib/queries/types";
import { cn, flag, WARMTH_META } from "@/lib/utils";
import { CategoryIcon } from "../CategoryIcon";
import { CircleBadge } from "../CirclePicker";
import { WarmthDot } from "../WarmthPicker";
import { LocalTime } from "./LocalTime";

/** What the hero needs: in the cached index row before the detail arrives. */
export type Head = Pick<PersonIndexRow, "id" | "displayName" | "avatarUrl" | "headline" | "company" | "warmth" | "circle" | "categoryIds" | "nextFollowupAt"> & {
  homeLocation: IndexLocation | null;
  stage?: Stage;
  listIds?: string[];
};

export function Hero({ head, categories, ref }: { head: Head; categories: Pick<Category, "id" | "name" | "color" | "icon">[]; ref: Ref<HTMLHeadingElement> }) {
  const { displayName: name, homeLocation: home } = head;
  const { data: lists } = useLists();
  const toMeet = head.stage === "to_meet";
  const role = [head.headline, head.company].filter(Boolean).join("\u00a0· ");
  const city = home && (
    <Link href={`/people?city=${home.id}`} className="hit-44 block max-w-full truncate rounded-xs text-subhead text-fg-2 hover:text-fg">
      <span aria-hidden>{flag(home.countryCode)}</span> {home.name}
    </Link>
  );
  return (
    <header className="pt-1 lg:pt-3">
      <div aria-hidden className="profile-wash" style={{ "--hue": paletteFor(name).hue } as CSSProperties} />
      <div className="flex items-center gap-4 lg:gap-6">
        <AvatarTransition personId={head.id}>
          <span className="profile-avatar rounded-full">
            <Avatar name={name} src={head.avatarUrl} size={96} />
          </span>
        </AvatarTransition>
        <div className="flex min-w-0 flex-1 flex-col gap-2 lg:flex-row lg:items-center lg:justify-between lg:gap-8">
          <div className="min-w-0">
            <h1 ref={ref} className={cn("text-balance break-words text-fg lg:text-large-title", name.length > 24 ? "text-title2" : "text-title1")}>
              {name}
            </h1>
            {role && <p className="mt-0.5 text-subhead text-balance text-fg-2 lg:text-body">{role}</p>}
          </div>
          {home && <LocalTime location={home}>{city}</LocalTime>}
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-1.5">
        {toMeet ? (
          <Link href="/to-meet" className="pressable hit-44 rounded-full">
            <Chip size="sm" active>
              To meet
            </Chip>
          </Link>
        ) : (
          <Chip size="sm">
            <WarmthDot warmth={head.warmth} className="size-2" />
            {WARMTH_META[head.warmth].label}
          </Chip>
        )}
        {categories.map((c) => (
          <Link key={c.id} href={`/people?cat=${c.id}`} className="pressable hit-44 rounded-full">
            <Chip size="sm" color={c.color}>
              <CategoryIcon name={c.icon} size={12} aria-hidden />
              {c.name}
            </Chip>
          </Link>
        ))}
        {!toMeet && <CircleBadge circle={head.circle} />}
        {lists?.map(
          (l) =>
            head.listIds?.includes(l.id) && (
              <Link key={l.id} href={`/to-meet?list=${l.id}`} className="pressable hit-44 rounded-full">
                <Chip size="sm">{listLabel(l)}</Chip>
              </Link>
            ),
        )}
      </div>
    </header>
  );
}
