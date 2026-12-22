import type { ReactNode } from "react";
import { Globe2, House, MessageCircle, Plus, Search, Settings, Users } from "lucide-react";
import { Logo } from "../../kit/Logo";
import { Kbd, cn } from "./parts";

export const SIDEBAR_W = 236;
const NAV = [
  { label: "Home", icon: House },
  { label: "People", icon: Users },
  { label: "Globe", icon: Globe2 },
  { label: "Chat", icon: MessageCircle },
  { label: "Settings", icon: Settings },
] as const;

/** Viewport centre of a sidebar item. */
export const navAt = (i: number) => ({ x: 118, y: 148 + 44 * i });

/** The app's canvas: `--bg` under a faint glow at the top (70vmax of a 1440 viewport). */
export function AppBg() {
  return <div className="absolute inset-0" style={{ background: "radial-gradient(1008px 320px at 50% -80px, var(--glow), transparent) no-repeat, var(--bg)" }} />;
}

/**
 * The ≥lg app frame: sidebar (logo, search + add, nav with the sliding pill, sync status) and the
 * main area. `active` is -1 on pages outside the nav (Import). `overlay` holds viewport-fixed layers.
 */
export function DesktopShell({ active, children, overlay, bg = true }: { active: number; children: ReactNode; overlay?: ReactNode; bg?: boolean }) {
  return (
    <div className="absolute inset-0 overflow-hidden text-fg">
      {bg && <AppBg />}
      <aside className="absolute inset-y-0 left-0 z-30 flex flex-col px-4 py-6" style={{ width: SIDEBAR_W }}>
        <div className="flex items-center gap-2.5 px-2">
          <Logo size={28} />
          <span className="text-headline text-fg">The Network</span>
        </div>
        <div className="mt-5 mb-4 flex gap-2">
          <span className="surface flex h-10 min-w-0 flex-1 items-center gap-2 rounded-sm pr-2 pl-3 text-subhead text-fg-3">
            <Search size={16} strokeWidth={2.2} />
            <span className="flex-1">Search</span>
            <Kbd>⌘K</Kbd>
          </span>
          <span className="grid size-10 shrink-0 place-items-center rounded-sm bg-accent-fill text-accent-fg">
            <Plus size={19} strokeWidth={2.4} />
          </span>
        </div>
        <nav className="relative flex flex-col gap-1">
          {active >= 0 && <span className="absolute inset-x-0 top-0 h-10 rounded-sm shadow-e1" style={{ background: "var(--surface-1)", transform: `translateY(${active * 44}px)` }} />}
          {NAV.map((item, i) => {
            const sel = i === active;
            return (
              <span key={item.label} className={cn("relative flex h-10 items-center gap-3 rounded-sm px-3 text-subhead font-medium", sel ? "text-fg" : "text-fg-2")}>
                <item.icon size={19} strokeWidth={sel ? 2.3 : 2} className={sel ? "text-accent-text" : undefined} />
                {item.label}
              </span>
            );
          })}
        </nav>
        <div className="mt-auto flex min-h-6 items-center gap-2 px-2 text-caption text-fg-3">
          <span className="size-2 rounded-full bg-success" />
          Synced
        </div>
      </aside>
      <main className="absolute inset-y-0 right-0 overflow-hidden" style={{ left: SIDEBAR_W }}>
        {children}
      </main>
      {overlay}
    </div>
  );
}
