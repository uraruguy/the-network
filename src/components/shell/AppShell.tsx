"use client";
import "@/app/transitions.css";
import "./shell.css";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Plus, Search } from "lucide-react";
import { Suspense, type CSSProperties, type ReactNode } from "react";
import { usePageLoaded } from "@/lib/idle";
import { useShownPathname } from "@/lib/nav-pending";
import { cn } from "@/lib/utils";
import { Logo } from "./Logo";
import { openQuickAdd, QuickAddPersonHost } from "@/components/people/QuickAddPersonHost";
import { openSearch } from "@/components/search/open-search";
import { SearchHost } from "@/components/search/SearchHost";
import { Kbd } from "@/components/ui/Kbd";
import { NAV, TABS, activeNavIndex, hidesTabBar, isFullBleed, transitionKey, type NavItem } from "./nav";
import { NavProgress } from "./NavProgress";
import { SyncStatus } from "./SyncStatus";
import { PageTransition, TAB } from "./transitions";
import { useKeyboardInset } from "./useKeyboardInset";

// Rarely shown (only without a required passkey): its own chunk, off every route's critical path.
const PasskeyPrompt = dynamic(() => import("@/components/auth/PasskeyPrompt").then((m) => m.PasskeyPrompt), { ssr: false });

/**
 * The app frame: ambient background, sidebar (≥lg) / floating tab bar (<lg), sync status,
 * passkey prompt, and the page transition boundary around every page.
 *
 * Renders on the server: nothing here waits for data or auth, so every (app) route stays static
 * and prefetchable and the shell paints instantly (also offline from the SW cache).
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const active = activeNavIndex(useShownPathname());
  const fullBleed = isFullBleed(pathname);
  const tabBarHidden = hidesTabBar(pathname);
  useKeyboardInset();

  return (
    <div className="app-shell" data-tabbar-hidden={tabBarHidden ? "" : undefined}>
      <div className="app-bg" aria-hidden />
      <a href="#content" className="skip-link">
        Skip to content
      </a>

      <Sidebar active={active} />

      <main id="content" className="min-w-0 flex-1 overflow-x-clip lg:pl-[var(--sidebar-w)]">
        {/* key: each navigation is an exit + enter pair (see PageTransition); settings sections share one. */}
        <PageTransition key={transitionKey(pathname)} className={fullBleed ? "page page-bleed" : "page page-column"}>
          {children}
        </PageTransition>
      </main>

      <TabBar active={active} hidden={tabBarHidden} />
      <Suspense>
        <NavProgress />
      </Suspense>
      <SyncStatus variant="floating" className="lg:hidden" />
      <p className="slow-note glass-thick specular elevation-e3">Taking longer than usual…</p>
      {/* App-wide quick add: ⌘N / N, ?new=1 (People track) */}
      <QuickAddPersonHost />
      <SearchHost />
      <PasskeyPrompt />
    </div>
  );
}

type NavLinkProps = { item: NavItem; on: boolean; className: string; children: ReactNode };

function NavLink({ item, on, className, children }: NavLinkProps) {
  const loaded = usePageLoaded();
  return (
    <Link
      href={item.href}
      prefetch={loaded ? undefined : false}
      transitionTypes={TAB}
      aria-current={on ? "page" : undefined}
      onPointerEnter={item.preload}
      onPointerDown={item.preload}
      onFocus={item.preload}
      // Home again while on Home: back to the top, ready to search.
      onClick={(e) => {
        if (item.href !== "/today" || window.location.pathname !== "/today") return;
        e.preventDefault();
        window.scrollTo({ top: 0, behavior: "smooth" });
        openSearch();
      }}
      className={cn("pressable relative z-[1] flex", className)}
    >
      {children}
    </Link>
  );
}

function Sidebar({ active }: { active: number }) {
  return (
    <aside className="sidebar fixed inset-y-0 left-0 z-[var(--z-chrome)] hidden w-[var(--sidebar-w)] flex-col px-4 py-6 lg:flex" aria-label="Sidebar">
      <Link href="/today" transitionTypes={TAB} className="flex items-center gap-2.5 rounded-sm px-2">
        <Logo size={28} />
        <span className="text-headline text-fg">The Network</span>
      </Link>
      <div className="mt-5 mb-4 flex gap-2">
        <button
          type="button"
          onClick={openSearch}
          className="pressable surface flex h-10 min-w-0 flex-1 items-center gap-2 rounded-sm pr-2 pl-3 text-subhead text-fg-3 hover:text-fg-2"
        >
          <Search size={16} strokeWidth={2.2} aria-hidden />
          <span className="flex-1 text-left">Search</span>
          <Kbd decorative>⌘K</Kbd>
        </button>
        <button
          type="button"
          aria-label="New person"
          title="New person  N"
          onClick={() => openQuickAdd()}
          className="pressable grid size-10 shrink-0 place-items-center rounded-sm bg-accent-fill text-accent-fg hover:brightness-105"
        >
          <Plus size={19} strokeWidth={2.4} aria-hidden />
        </button>
      </div>
      <nav
        aria-label="Primary"
        className="nav-list relative flex flex-col gap-1"
        data-active={active >= 0 ? "" : undefined}
        style={{ "--i": Math.max(active, 0) } as CSSProperties}
      >
        <span aria-hidden className="nav-pill" />
        {NAV.map((item, i) => {
          const on = i === active;
          return (
            <NavLink
              key={item.href}
              item={item}
              on={on}
              className={cn("h-10 items-center gap-3 rounded-sm px-3 text-subhead font-medium", on ? "text-fg" : "text-fg-2 hover:text-fg")}
            >
              <item.icon size={19} strokeWidth={on ? 2.3 : 2} aria-hidden className={on ? "text-accent-text" : undefined} />
              {item.label}
            </NavLink>
          );
        })}
      </nav>
      <div className="mt-auto px-2">
        <SyncStatus />
      </div>
    </aside>
  );
}

function TabBar({ active, hidden }: { active: number; hidden: boolean }) {
  const shown = active < TABS.length ? active : -1;
  return (
    <nav aria-label="Primary" className="tab-bar fixed inset-x-0 bottom-0 z-[var(--z-chrome)] px-4 lg:hidden" data-hidden={hidden ? "" : undefined} inert={hidden}>
      <div className="mx-auto flex max-w-[440px] gap-2.5">
        <div
          className="tab-list glass-thick specular relative flex h-[62px] flex-1 items-stretch rounded-full p-1"
          data-active={shown >= 0 ? "" : undefined}
          style={{ "--i": Math.max(shown, 0), "--n": TABS.length } as CSSProperties}
        >
          <span aria-hidden className="tab-pill" />
          {TABS.map((item, i) => {
            const on = i === shown;
            return (
              <NavLink key={item.href} item={item} on={on} className={cn("min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-full", on ? "text-accent-text" : "text-fg-2")}>
                <item.icon size={22} strokeWidth={on ? 2.3 : 1.9} aria-hidden />
                <span className="text-caption2 font-medium">{item.label}</span>
              </NavLink>
            );
          })}
        </div>
        <button type="button" aria-label="New person" onClick={() => openQuickAdd()} className="pressable grid size-[62px] shrink-0 place-items-center rounded-full bg-accent-fill text-accent-fg specular elevation-e3">
          <Plus size={26} strokeWidth={2.4} aria-hidden />
        </button>
      </div>
    </nav>
  );
}
