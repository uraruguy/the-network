/**
 * The properties of a person as chips: what each one reads as once it is set, and how it is
 * cleared. Pure; unit-tested in properties.test.ts.
 */
import { formatBirthday } from "@/components/ui/date/birthday";
import { fromISODate } from "@/components/ui/date/presets";
import type { Stage } from "@/lib/constants";
import { formatShortDate } from "@/lib/format";
import { CIRCLE_META, flag, WARMTH_META } from "@/lib/utils";
import { emptyPerson, type PersonFormValues } from "../PersonForm";

export const PROPERTIES = ["city", "work", "activities", "categories", "tags", "met", "followUp", "contact", "birthday", "warmth", "circle", "about", "help", "lists"] as const;
export type PropertyId = (typeof PROPERTIES)[number] | "why";
/** For someone to meet: where and when first, and nothing that needs having met. */
const TO_MEET: readonly PropertyId[] = ["lists", "followUp", "city", "work", "contact", "categories", "tags", "activities", "about"];

/** The chips of the composer. Editing leaves out the follow-up; adding asks "why" in the note field. */
export function propertiesFor(stage: Stage, mode: "add" | "edit"): readonly PropertyId[] {
  const ids: readonly PropertyId[] = stage === "to_meet" ? (mode === "edit" ? ["why", ...TO_MEET] : TO_MEET) : PROPERTIES;
  return mode === "edit" ? ids.filter((id) => id !== "followUp") : ids;
}

export const WHY_PLACEHOLDER = "Why do you want to meet? What would you talk about?";

/** Drops what was filled in as "I know them" and isn't asked about someone to meet. */
export const withoutHidden = (v: ComposerValues): ComposerValues =>
  v.stage === "to_meet" ? PROPERTIES.filter((id) => !TO_MEET.includes(id)).reduce((next, id) => ({ ...next, ...clearProperty(id) }), v) : v;

export const REASON_MAX = 2000;

/** A follow-up to create with the person: a local day and what it is about. */
type FollowUp = { date: string; message: string };
export type ComposerValues = PersonFormValues & { followUp: FollowUp | null; stage: Stage };

type Lookups = {
  categories?: readonly { id: string; name: string }[];
  activities?: readonly { id: string; name: string; emoji: string | null }[];
  lists?: readonly { id: string; name: string }[];
  now?: number;
};

const CONTACT = ["phone", "email", "linkedin", "xHandle", "instagram", "website"] as const;

const join = (parts: (string | null | undefined | false)[], sep = " · ") => parts.filter(Boolean).join(sep);
const few = (items: string[], max = 2) => (items.length > max ? `${items.slice(0, max).join(", ")} +${items.length - max}` : items.join(", "));
const named = (ids: string[], rows: readonly { id: string; name: string }[] | undefined, noun: string, label = (r: { name: string }) => r.name) => {
  const found = ids.flatMap((id) => rows?.find((r) => r.id === id) ?? []);
  return found.length === ids.length ? found.map(label) : ids.length ? [`${ids.length} ${noun}`] : [];
};

/** What the chip shows; "" while the property is empty. */
export function propertyValue(id: PropertyId, v: ComposerValues, l: Lookups = {}): string {
  switch (id) {
    case "city":
      return v.homeLocation ? join([v.homeLocation.name, flag(v.homeLocation.countryCode)], " ") : "";
    case "work":
      return v.headline.trim() && v.company.trim() ? `${v.headline.trim()} at ${v.company.trim()}` : v.headline.trim() || v.company.trim();
    case "activities": {
      const items = named(v.activityIds, l.activities, v.activityIds.length === 1 ? "activity" : "activities", (a) => (a as { emoji?: string | null }).emoji || a.name);
      return items.length > 5 ? `${items.slice(0, 5).join(" ")} +${items.length - 5}` : items.join(" ");
    }
    case "categories":
      return few(named(v.categoryIds, l.categories, v.categoryIds.length === 1 ? "category" : "categories"));
    case "tags":
      return few(v.tagNames);
    case "met":
      return join([v.metContext.trim(), v.introducedBy && `via ${v.introducedBy.displayName}`, v.metAt && formatShortDate(fromISODate(v.metAt), l.now), v.metLocation?.name]);
    case "followUp":
      return v.followUp ? formatShortDate(fromISODate(v.followUp.date), l.now) : "";
    case "contact":
      return few(CONTACT.map((k) => v[k].trim()).filter(Boolean), 1);
    case "birthday":
      return formatBirthday(v.birthday);
    case "warmth":
      return WARMTH_META[v.warmth].label;
    case "circle":
      return v.circle ? CIRCLE_META[v.circle].short : "";
    case "about":
      return few([...v.languages, ...v.interests]);
    case "lists":
      return few(named(v.listIds, l.lists, v.listIds.length === 1 ? "list" : "lists"));
    case "why":
      return v.meetReason.trim();
    case "help":
      return join([v.howICanHelp.trim(), v.whatICanAsk.trim()]);
  }
}

const pick = <K extends Exclude<keyof ComposerValues, "stage">>(...ks: K[]) => Object.fromEntries(ks.map((k) => [k, k === "followUp" ? null : emptyPerson[k as keyof PersonFormValues]])) as Pick<ComposerValues, K>;

const CLEAR: Record<PropertyId, Partial<ComposerValues>> = {
  city: pick("homeLocation"),
  work: pick("headline", "company"),
  activities: pick("activityIds"),
  categories: pick("categoryIds"),
  tags: pick("tagNames"),
  met: pick("metContext", "introducedBy", "metAt", "metLocation"),
  followUp: pick("followUp"),
  contact: pick(...CONTACT),
  birthday: pick("birthday"),
  warmth: pick("warmth"),
  circle: pick("circle"),
  about: pick("languages", "interests"),
  help: pick("howICanHelp", "whatICanAsk"),
  lists: pick("listIds"),
  why: pick("meetReason"),
};

/** The patch that empties a property (warmth goes back to its default). */
export const clearProperty = (id: PropertyId): Partial<ComposerValues> => CLEAR[id];

export const isCleared = (id: PropertyId, v: ComposerValues) => Object.entries(CLEAR[id]).every(([k, empty]) => JSON.stringify(v[k as keyof ComposerValues]) === JSON.stringify(empty));
