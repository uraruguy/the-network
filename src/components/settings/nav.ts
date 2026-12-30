import { Bell, Blocks, CircleUserRound, Database, ListChecks, Palette, PlugZap, Puzzle, ShieldCheck, Shapes, Tag, type LucideIcon } from "lucide-react";

/**
 * Settings sections: one registry drives the phone index, the desktop sidebar, search and the
 * `/settings/[section]` route (unknown ids 404).
 */
export const SECTION_IDS = ["profile", "appearance", "digest", "categories", "activities", "tags", "connections", "apps", "security", "data", "setup"] as const;
export type SectionId = (typeof SECTION_IDS)[number];

export type SectionMeta = {
  id: SectionId;
  label: string;
  /** Title on the detail page when it differs from the list label. */
  title?: string;
  /** One line under the title. */
  description?: string;
  icon: LucideIcon;
  /** Tile hue (a CSS value; palette variables keep light and dark in step). */
  color: string;
  /** Extra words the settings search matches. */
  keywords: string;
};

export const SECTIONS: Record<SectionId, SectionMeta> = {
  profile: { id: "profile", label: "You", title: "Your profile", icon: CircleUserRound, color: "var(--accent)", keywords: "name profile home base city timezone time zone account email" },
  appearance: { id: "appearance", label: "Appearance", description: "How The Network looks on this device.", icon: Palette, color: "var(--palette-amber)", keywords: "theme dark light mode auto colour color" },
  digest: { id: "digest", label: "Daily digest", description: "One e-mail on mornings when someone is due or has a birthday coming up.", icon: Bell, color: "var(--palette-coral)", keywords: "email e-mail reminders follow up morning notification hour schedule preview" },
  categories: { id: "categories", label: "Categories", description: "Group people the way you think about them. Categories colour the globe and filter every list.", icon: Shapes, color: "var(--palette-violet)", keywords: "groups colours colors icons globe" },
  activities: { id: "activities", label: "Activities", description: "Things you do with people. They show on profiles and filter the globe.", icon: Blocks, color: "var(--palette-green)", keywords: "hobbies sports things together emoji order" },
  tags: { id: "tags", label: "Tags", description: "Free-form labels you add on people. Rename them, merge duplicates or tidy up.", icon: Tag, color: "var(--palette-rose)", keywords: "labels merge rename" },
  connections: { id: "connections", label: "AI & e-mail", title: "Connections", description: "Bring your own AI key and e-mail sender. Change providers any time.", icon: PlugZap, color: "var(--palette-teal)", keywords: "ai anthropic openrouter claude api key model email e-mail resend smtp mail test connection" },
  apps: { id: "apps", label: "Connected apps", description: "Use your network from Claude, ChatGPT, Cursor and other AI apps over MCP.", icon: Puzzle, color: "var(--palette-sky)", keywords: "mcp tokens claude desktop oauth api access integrations" },
  security: { id: "security", label: "Security", description: "Passkeys, recovery codes, your password and signed-in devices.", icon: ShieldCheck, color: "var(--palette-indigo)", keywords: "passkey password recovery codes sessions sign in two factor" },
  data: { id: "data", label: "Your data", description: "Everything you put in is yours. Take it with you any time.", icon: Database, color: "var(--warm-archive)", keywords: "export import json backup restore key apple notes download" },
  setup: { id: "setup", label: "Setup checklist", description: "What this install needs to work fully.", icon: ListChecks, color: "var(--accent)", keywords: "install self host status migrations health ready" },
};

export type SectionGroup = { header?: string; ids: SectionId[] };

/** List order (the profile row and the setup row are rendered separately). */
export const GROUPS: SectionGroup[] = [
  { ids: ["appearance", "digest"] },
  { header: "Organize", ids: ["categories", "activities", "tags"] },
  { header: "Connections", ids: ["connections", "apps"] },
  { header: "Privacy & security", ids: ["security", "data"] },
];

export const isSectionId = (s: string): s is SectionId => (SECTION_IDS as readonly string[]).includes(s);

export const sectionHref = (id: SectionId) => `/settings/${id}`;
