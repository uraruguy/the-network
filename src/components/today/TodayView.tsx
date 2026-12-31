"use client";
import "./home.css";
import { listJoin } from "@/components/people/duplicates";
import { LoadError } from "@/components/ui/LoadError";
import { useLoad } from "@/lib/offline/useLoad";
import { useLists } from "@/lib/queries/lists";
import { useRecentNotes } from "@/lib/queries/notes";
import { useEveryone } from "@/lib/queries/people";
import { useReminders } from "@/lib/queries/reminders";
import { FollowUps } from "./FollowUps";
import { HomeHero } from "./HomeHero";
import { Inbox } from "./Inbox";
import { RecentNotes } from "./RecentNotes";
import { RecentPeople } from "./RecentPeople";
import { Reconnect } from "./Reconnect";
import { ToApproach } from "./ToApproach";

/**
 * Home: find someone (search, then whoever you had open last), who to approach, what's due, people worth
 * reconnecting with and recent notes. Two columns from xl.
 *
 * Every section renders its own skeleton until its `useLoad()` is ready (hydrated + cache restored + data),
 * so the server render, hydration and a cold start all show the same layout. What couldn't be loaded
 * steps aside, and one notice names it all.
 */
export function TodayView() {
  return (
    <HomeHero>
      <RecentPeople />
      <NotLoaded />
      <Inbox />
      <div className="mt-8 grid gap-8 lg:mt-12 xl:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] xl:gap-10">
        <div className="min-w-0">
          <ToApproach />
          <FollowUps />
        </div>
        <div className="min-w-0 space-y-8">
          <Reconnect />
          <RecentNotes />
        </div>
      </div>
    </HomeHero>
  );
}

function NotLoaded() {
  const loads = { people: useLoad(useEveryone()), lists: useLoad(useLists()), "follow-ups": useLoad(useReminders()), notes: useLoad(useRecentNotes(6)) };
  const failed = Object.entries(loads).filter(([, load]) => load.failed);
  if (!failed.length) return null;
  return (
    <LoadError
      compact
      className="surface mx-auto mt-8 max-w-[640px] rounded-lg px-4"
      what={`your ${listJoin(failed.map(([what]) => what))}`}
      load={{
        error: failed.find(([, load]) => load.error)?.[1].error,
        retrying: failed.some(([, load]) => load.retrying),
        retry: () => failed.forEach(([, load]) => load.retry()),
      }}
    />
  );
}
