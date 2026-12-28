"use client";
import "./home.css";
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
 * Every section renders its own skeleton until `useQueryReady()` (hydrated + cache restored + data),
 * so the server render, hydration and a cold start all show the same layout.
 */
export function TodayView() {
  return (
    <HomeHero>
      <RecentPeople />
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
