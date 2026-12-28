"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Avatar } from "@/components/glass/Avatar";
import { registerSearch } from "@/components/search/open-search";
import { PeopleSearch } from "@/components/search/PeopleSearch";
import { TAB } from "@/components/shell/transitions";
import { useHydrated } from "@/components/shell/useHydrated";
import { useNow } from "@/lib/clock";
import { formatDate } from "@/lib/format";
import { MQ } from "@/lib/media";
import { useReadyData } from "@/lib/offline/useCacheReady";
import { useProfile, useStats } from "@/lib/queries/misc";
import { useApproachPlan } from "@/lib/queries/to-meet";
import { greeting } from "./today-data";

/**
 * Top of Home: the greeting and the one thing it's for, finding a person. While you search, the
 * greeting folds away on phones and `children` (the rest of the page) makes room for the results.
 */
export function HomeHero({ children }: { children: ReactNode }) {
  const input = useRef<HTMLInputElement>(null);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    // With a keyboard at hand, land ready to type; on touch that would pop up the keyboard.
    if (window.matchMedia(MQ.hover).matches) input.current?.focus({ preventScroll: true });
    return registerSearch(() => {
      window.scrollTo({ top: 0, behavior: "smooth" });
      input.current?.focus({ preventScroll: true });
    });
  }, []);

  return (
    <div className="home" data-searching={searching ? "" : undefined}>
      <div className="home-greeting">
        <Greeting />
      </div>
      <div className="mx-auto w-full max-w-[640px]">
        <PeopleSearch inputRef={input} onSearchingChange={setSearching} />
      </div>
      <div className={searching ? "hidden" : "search-idle"}>{children}</div>
    </div>
  );
}

function Greeting() {
  // The server's clock and time zone aren't the device's: until hydration, fixed text holds the space.
  const hydrated = useHydrated();
  const now = useNow();
  const profile = useReadyData(useProfile());
  return (
    <header className="flex items-start justify-between gap-3 pb-5 lg:justify-center lg:pt-[6vh] lg:pb-7 lg:text-center">
      <div className="min-w-0" style={{ visibility: hydrated ? undefined : "hidden" }}>
        <p className="text-subhead text-fg-3">{hydrated ? formatDate(now, { weekday: "long", day: "numeric", month: "long", year: undefined }) : "Today"}</p>
        <h1 className="mt-0.5 text-title1 text-balance text-fg sm:text-large-title">{hydrated ? greeting(now, profile?.displayName) : "Good evening"}</h1>
        <Counts />
      </div>
      <Link href="/settings" transitionTypes={TAB} aria-label="Settings" className="pressable hit-44 mt-1 rounded-full lg:hidden">
        <Avatar name={profile?.displayName || profile?.email || ""} size={40} />
      </Link>
    </header>
  );
}

function Counts() {
  const stats = useReadyData(useStats());
  const due = stats ? stats.overdue + stats.dueToday : 0;
  const approach = useApproachPlan().plan.filter((a) => a.step === "today").length;
  const link = "rounded-xs hover:text-fg";
  return (
    <p className="mt-1 min-h-5 text-subhead text-fg-2 tabular-nums">
      {stats && (
        <>
          <Link href="/people" transitionTypes={TAB} className={link}>
            {stats.people.toLocaleString("en")} people
          </Link>
          {" · "}
          <Link href="/globe" transitionTypes={TAB} className={link}>
            {stats.cities.toLocaleString("en")} {stats.cities === 1 ? "city" : "cities"}
          </Link>
          {approach > 0 && (
            <>
              {" · "}
              <a href="#approach" className="rounded-xs font-medium text-accent-text">
                {approach} to approach
              </a>
            </>
          )}
          {due > 0 && (
            <>
              {" · "}
              <a href="#due" className="rounded-xs font-medium text-accent-text">
                {due} due
              </a>
            </>
          )}
        </>
      )}
    </p>
  );
}
