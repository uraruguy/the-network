"use client";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Avatar } from "@/components/glass/Avatar";
import { useReadyData } from "@/lib/offline/useCacheReady";
import { useProfile } from "@/lib/queries/settings";
import { SettingsIndexList } from "./SettingsNav";
import { BackLink } from "./SettingsShell";
import { SetupChecklist } from "./sections/SetupSection";

/**
 * `/settings`. Phones: the grouped index (every section drills in), one step from Home. Desktop:
 * the sidebar already lists the sections, so the detail pane shows an overview — who you are and
 * what's left to set up.
 */
export function SettingsView() {
  const profile = useReadyData(useProfile());
  return (
    <>
      <div className="mx-auto max-w-[660px] lg:hidden">
        <BackLink href="/today">Home</BackLink>
        <h1 className="mb-4 text-title1 text-fg">Settings</h1>
        <SettingsIndexList />
      </div>

      <div className="hidden max-w-[660px] lg:block">
        <h1 className="mb-6 text-title1 text-fg">Settings</h1>
        <Link href="/settings/profile" className="surface pressable mb-7 flex items-center gap-4 rounded-lg p-4 hover:bg-surface-2">
          <Avatar name={profile?.displayName || profile?.email || "?"} size={56} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-title3 text-fg">{profile?.displayName || "Add your name"}</span>
            <span className="block min-h-5 truncate text-subhead text-fg-3">{[profile?.email, profile?.homeLocation?.name].filter(Boolean).join(" · ")}</span>
          </span>
          <ChevronRight size={18} strokeWidth={2.4} className="shrink-0 text-fg-4" aria-hidden />
        </Link>
        <SetupChecklist compact />
      </div>
    </>
  );
}
