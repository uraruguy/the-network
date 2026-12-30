"use client";
import "./settings.css";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import type { ReactNode } from "react";
import { NAV_BACK } from "@/components/shell/transitions";
import { useShownPathname } from "@/lib/nav-pending";
import { isSectionId, SECTIONS, type SectionId } from "./nav";
import { SettingsSidebar } from "./SettingsNav";

/**
 * Settings layout. Phones (< lg): each route is a full screen — the index at /settings, a section
 * with a back button at /settings/<id>. Desktop (≥ lg): two panes like macOS System Settings — the
 * sidebar stays put and only the detail pane changes.
 */
export function SettingsShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const shown = useShownPathname();
  const segment = (shown.startsWith("/settings") ? shown : pathname).split("/")[2] ?? "";
  const active = isSectionId(segment) ? segment : null;
  return (
    <div className="lg:grid lg:grid-cols-[228px_minmax(0,1fr)] lg:items-start lg:gap-12">
      <aside className="sticky top-8 hidden lg:block">
        <SettingsSidebar active={active} />
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

/** Back link at the top of a phone screen. */
export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      transitionTypes={NAV_BACK}
      className="pressable mb-1 -ml-2 inline-flex h-11 items-center gap-0.5 rounded-full pr-3 pl-1 text-body text-accent-text hover:bg-accent-soft lg:hidden"
    >
      <ChevronLeft size={24} strokeWidth={2.4} aria-hidden />
      {children}
    </Link>
  );
}

/** Header + body of one settings section (back button on phones). */
export function SectionPage({ id, actions, children }: { id: SectionId; actions?: ReactNode; children: ReactNode }) {
  const s = SECTIONS[id];
  return (
    <div className="mx-auto w-full max-w-[660px] lg:mx-0">
      <BackLink href="/settings">Settings</BackLink>
      <header className="mb-6">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-title1 text-fg">{s.title ?? s.label}</h1>
          {actions}
        </div>
        {s.description && <p className="mt-1 text-subhead text-pretty text-fg-2">{s.description}</p>}
      </header>
      <div className="space-y-7">{children}</div>
    </div>
  );
}
