"use client";
import Link from "next/link";
import { LogOut } from "lucide-react";
import { motion } from "motion/react";
import { useQueryClient } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { Avatar } from "@/components/glass/Avatar";
import { IconTile } from "@/components/ui/IconTile";
import { InsetGroup } from "@/components/ui/InsetGroup";
import { ListRow } from "@/components/ui/ListRow";
import { SearchField } from "@/components/ui/SearchField";
import { matchesQuery } from "@/components/ui/search";
import { Spinner } from "@/components/ui/Spinner";
import { confirm } from "@/components/ui/confirm";
import { preloadSignOut } from "@/lib/auth/signout";
import { useOnIdle } from "@/lib/idle";
import { spring } from "@/lib/motion";
import { useReadyData } from "@/lib/offline/useCacheReady";
import { useProfile } from "@/lib/queries/settings";
import { cn } from "@/lib/utils";
import { GROUPS, SECTIONS, SECTION_IDS, sectionHref, type SectionId } from "./nav";
import { signOut } from "./signOut";
import { useSectionValues } from "./useSectionValues";

function useSearch() {
  const [query, setQuery] = useState("");
  const matches = query.trim() ? SECTION_IDS.filter((id) => matchesQuery(`${SECTIONS[id].label} ${SECTIONS[id].title ?? ""} ${SECTIONS[id].keywords}`, query)) : null;
  return { query, setQuery, matches };
}

function useSignOut() {
  const qc = useQueryClient();
  const [signingOut, setSigningOut] = useState(false);
  useOnIdle(preloadSignOut);
  const onSignOut = async () => {
    if (!(await confirm({ title: "Sign out?", message: "You'll need your password and passkey to sign back in.", confirmLabel: "Sign out", destructive: true }))) return;
    setSigningOut(true); // until the login page replaces this one
    await signOut(qc);
  };
  return { signingOut, onSignOut };
}

type Account = { displayName: string | null; email: string };

/** Blank (but as tall) until the profile is here, so no placeholder name flashes by. */
const accountName = (profile?: Account) => (profile ? profile.displayName || "Your name" : "\u00a0");

export function AccountAvatar({ profile, size }: { profile?: Account; size: number }) {
  return profile ? <Avatar name={profile.displayName || profile.email} size={size} /> : <span className="shrink-0 rounded-full bg-fill-1" style={{ width: size, height: size }} />;
}

/* ---------- phone: grouped index ---------- */

/** Phone index: account, what is left to set up, grouped sections, sign out. */
export function SettingsIndexList() {
  const profile = useReadyData(useProfile());
  const values = useSectionValues();
  const { query, setQuery, matches } = useSearch();
  const { signingOut, onSignOut } = useSignOut();

  return (
    <div className="space-y-6">
      <SearchField value={query} onChange={setQuery} placeholder="Search settings" aria-label="Search settings" />

      {matches ? (
        <InsetGroup header={matches.length ? "Results" : undefined}>
          {matches.length ? (
            matches.map((id) => <SectionRow key={id} id={id} value={values[id]} />)
          ) : (
            <p className="px-4 py-6 text-center text-subhead text-fg-3">No settings match “{query.trim()}”.</p>
          )}
        </InsetGroup>
      ) : (
        <>
          <InsetGroup>
            <ListRow
              href={sectionHref("profile")}
              leading={<AccountAvatar profile={profile} size={52} />}
              label={<span className="text-headline">{accountName(profile)}</span>}
              description={profile?.email ?? " "}
              className="py-1.5"
            />
            {!!values.setupRemaining && (
              <ListRow href={sectionHref("setup")} icon={<SECTIONS.setup.icon />} iconColor={SECTIONS.setup.color} label="Finish setting up" accessory={<CountBadge count={values.setupRemaining} />} />
            )}
          </InsetGroup>

          {GROUPS.map((g, i) => (
            <InsetGroup key={i} header={g.header}>
              {g.ids.map((id) => (
                <SectionRow key={id} id={id} value={values[id]} />
              ))}
            </InsetGroup>
          ))}

          {values.setupRemaining === 0 && (
            <InsetGroup>
              <SectionRow id="setup" value="All set" />
            </InsetGroup>
          )}

          <InsetGroup>
            <ListRow icon={<LogOut />} label="Sign out" destructive loading={signingOut} onClick={onSignOut} />
          </InsetGroup>
        </>
      )}
    </div>
  );
}

function SectionRow({ id, value }: { id: SectionId; value?: ReactNode }) {
  const s = SECTIONS[id];
  const isNode = value !== undefined && value !== null && typeof value === "object";
  return <ListRow href={sectionHref(id)} icon={<s.icon />} iconColor={s.color} label={s.label} {...(isNode ? { accessory: value } : { value })} chevron />;
}

function CountBadge({ count }: { count: number }) {
  return (
    <span className="grid h-5.5 min-w-5.5 place-items-center rounded-full bg-accent-soft px-1.5 text-caption font-semibold text-accent-text tabular-nums" aria-label={`${count} left`}>
      {count}
    </span>
  );
}

/* ---------- desktop: sidebar ---------- */

/** Flush section list beside the detail pane: search, account, sections, sign out. */
export function SettingsSidebar({ active }: { active: SectionId | null }) {
  const profile = useReadyData(useProfile());
  const values = useSectionValues();
  const { query, setQuery, matches } = useSearch();
  const { signingOut, onSignOut } = useSignOut();
  const setupLeft = values.setupRemaining ?? 0;

  return (
    <nav aria-label="Settings" className="flex max-h-[calc(100dvh-64px)] flex-col">
      <SearchField value={query} onChange={setQuery} placeholder="Search settings" aria-label="Search settings" />
      <div className="no-scrollbar -mx-1 mt-3 min-h-0 flex-1 overflow-y-auto overscroll-contain px-1 pb-2">
        {matches ? (
          <ul className="space-y-0.5">
            {matches.map((id) => (
              <SidebarItem key={id} id={id} active={active === id} />
            ))}
            {!matches.length && <li className="px-2.5 py-3 text-subhead text-fg-3">No matches</li>}
          </ul>
        ) : (
          <>
            <SidebarLink href={sectionHref("profile")} active={active === "profile"} className="min-h-13">
              <AccountAvatar profile={profile} size={36} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-subhead font-semibold text-fg">{accountName(profile)}</span>
                <span className="block min-h-4 truncate text-caption text-fg-3">{profile?.email}</span>
              </span>
            </SidebarLink>
            {GROUPS.map((g, i) => (
              <div key={i} className="pt-3">
                {g.header && <p className="px-2.5 pb-1 text-footnote font-medium text-fg-3">{g.header}</p>}
                <ul className="space-y-0.5">
                  {g.ids.map((id) => (
                    <SidebarItem key={id} id={id} active={active === id} attention={values.attention[id]} />
                  ))}
                </ul>
              </div>
            ))}
            <ul className="space-y-0.5 pt-3">
              <SidebarItem id="setup" active={active === "setup"} count={setupLeft} />
              <li>
                <button type="button" onClick={onSignOut} disabled={signingOut} className="pressable flex min-h-10 w-full items-center gap-2.5 rounded-sm px-2.5 text-left text-subhead text-fg-2 hover:text-danger">
                  <span className="grid size-6 place-items-center" aria-hidden>
                    {signingOut ? <Spinner size={16} /> : <LogOut size={16} />}
                  </span>
                  Sign out
                </button>
              </li>
            </ul>
          </>
        )}
      </div>
    </nav>
  );
}

/** One row; the pill behind the active one glides between rows (the sidebar outlives navigations). */
function SidebarLink({ href, active, className, children }: { href: string; active: boolean; className?: string; children: ReactNode }) {
  return (
    <Link href={href} aria-current={active ? "page" : undefined} className={cn("pressable relative isolate flex min-h-10 items-center gap-2.5 rounded-sm px-2.5 outline-offset-0", active ? "text-fg" : "text-fg-2 hover:text-fg", className)}>
      {active && <motion.span layoutId="settings-pill" transition={spring.smooth} className="surface absolute inset-0 -z-10 rounded-sm" aria-hidden />}
      {children}
    </Link>
  );
}

function SidebarItem({ id, active, attention, count = 0 }: { id: SectionId; active: boolean; attention?: "error" | "warn"; count?: number }) {
  const s = SECTIONS[id];
  return (
    <li>
      <SidebarLink href={sectionHref(id)} active={active}>
        <IconTile color={s.color} size={24}>
          <s.icon strokeWidth={2.2} />
        </IconTile>
        <span className="min-w-0 flex-1 truncate text-subhead font-medium">{s.label}</span>
        {attention && <span className={cn("size-2 shrink-0 rounded-full", attention === "error" ? "bg-danger" : "bg-warning")} role="img" aria-label={attention === "error" ? "Needs attention" : "Not finished"} />}
        {count > 0 && <CountBadge count={count} />}
      </SidebarLink>
    </li>
  );
}
