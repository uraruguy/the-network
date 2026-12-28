"use client";
/** A person as form values: defaults, conversion to the API's create/patch bodies, validation. */
import { confirm } from "@/components/ui/confirm";
import type { Circle, Warmth } from "@/lib/constants";
import type { PersonDetailApi } from "@/lib/queries/types";
import type { LocationInput, PersonInput, PersonPatch } from "@/lib/schemas";
import type { PersonPick } from "./PersonPicker";

export type PersonFormValues = {
  displayName: string;
  headline: string;
  company: string;
  homeLocation: LocationInput | null;
  categoryIds: string[];
  warmth: Warmth;
  circle: Circle | null;
  activityIds: string[];
  tagNames: string[];
  listIds: string[];
  meetReason: string;
  introducedBy: PersonPick | null;
  metContext: string;
  metAt: string | null;
  metLocation: LocationInput | null;
  email: string;
  phone: string;
  linkedin: string;
  xHandle: string;
  instagram: string;
  website: string;
  birthday: string | null;
  languages: string[];
  interests: string[];
  howICanHelp: string;
  whatICanAsk: string;
};

export type PersonFormErrors = Partial<Record<keyof PersonFormValues, string>>;

export const emptyPerson: PersonFormValues = {
  displayName: "",
  headline: "",
  company: "",
  homeLocation: null,
  categoryIds: [],
  warmth: "active",
  circle: null,
  activityIds: [],
  tagNames: [],
  listIds: [],
  meetReason: "",
  introducedBy: null,
  metContext: "",
  metAt: null,
  metLocation: null,
  email: "",
  phone: "",
  linkedin: "",
  xHandle: "",
  instagram: "",
  website: "",
  birthday: null,
  languages: [],
  interests: [],
  howICanHelp: "",
  whatICanAsk: "",
};

type Loc = NonNullable<PersonDetailApi["homeLocation"]>;
const toLocationInput = (l: Loc | null | undefined): LocationInput | null =>
  l ? { cityId: l.cityId, name: l.name, admin: l.admin, country: l.country, countryCode: l.countryCode, lat: l.lat, lng: l.lng, timezone: l.timezone } : null;

export function personToFormValues(p: PersonDetailApi): PersonFormValues {
  return {
    displayName: p.displayName,
    headline: p.headline ?? "",
    company: p.company ?? "",
    homeLocation: toLocationInput(p.homeLocation),
    categoryIds: p.categoryIds ?? [],
    warmth: p.warmth,
    circle: p.circle,
    activityIds: p.activityIds ?? [],
    tagNames: (p.tags ?? []).map((t) => t.name),
    listIds: p.listIds ?? [],
    meetReason: p.meetReason ?? "",
    introducedBy: p.introducedBy ? { id: p.introducedBy.id, displayName: p.introducedBy.displayName, avatarUrl: p.introducedBy.avatarUrl } : null,
    metContext: p.metContext ?? "",
    metAt: p.metAt ? String(p.metAt).slice(0, 10) : null,
    metLocation: toLocationInput(p.metLocation),
    email: p.email ?? "",
    phone: p.phone ?? "",
    linkedin: p.linkedin ?? "",
    xHandle: p.xHandle ?? "",
    instagram: p.instagram ?? "",
    website: p.website ?? "",
    birthday: p.birthday ? String(p.birthday).slice(0, 10) : null,
    languages: p.languages ?? [],
    interests: p.interests ?? [],
    howICanHelp: p.howICanHelp ?? "",
    whatICanAsk: p.whatICanAsk ?? "",
  };
}

const str = (x: string) => (x.trim() ? x.trim() : null);
const handle = (x: string) => str(x.replace(/^@+/, "@"));

/** Full create input. */
export function toPersonInput(v: PersonFormValues): PersonInput {
  return {
    displayName: v.displayName.replace(/\s+/g, " ").trim(),
    headline: str(v.headline),
    company: str(v.company),
    homeLocation: v.homeLocation,
    categoryIds: v.categoryIds,
    warmth: v.warmth,
    circle: v.circle,
    activityIds: v.activityIds,
    tagNames: v.tagNames,
    listIds: v.listIds,
    meetReason: str(v.meetReason),
    introducedById: v.introducedBy?.id ?? null,
    metContext: str(v.metContext),
    metAt: v.metAt,
    metLocation: v.metLocation,
    email: str(v.email),
    phone: str(v.phone),
    linkedin: str(v.linkedin),
    xHandle: handle(v.xHandle),
    instagram: handle(v.instagram),
    website: str(v.website),
    birthday: v.birthday,
    languages: v.languages,
    interests: v.interests,
    howICanHelp: str(v.howICanHelp),
    whatICanAsk: str(v.whatICanAsk),
  };
}

const sameJson = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const locKey = (l: LocationInput | null | undefined) => (l ? `${l.cityId ?? ""}|${l.name}|${l.country}` : null);

/** Only what changed between `initial` and `v` (a minimal PATCH body). */
export function toPersonPatch(initial: PersonFormValues, v: PersonFormValues): PersonPatch {
  const a = toPersonInput(initial);
  const b = toPersonInput(v);
  const patch: Record<string, unknown> = {};
  for (const key of Object.keys(b) as (keyof PersonInput)[]) {
    if (key === "homeLocation" || key === "metLocation") {
      if (locKey(a[key]) !== locKey(b[key])) patch[key] = b[key] ?? null;
    } else if (!sameJson(a[key], b[key])) patch[key] = b[key];
  }
  return patch as PersonPatch;
}

export function isPersonDirty(initial: PersonFormValues, v: PersonFormValues) {
  return Object.keys(toPersonPatch(initial, v)).length > 0;
}

/** Asks before throwing away edits. Resolves true when it's fine to close. */
export async function confirmDiscard(dirty: boolean): Promise<boolean> {
  if (!dirty) return true;
  return confirm({ title: "Discard changes?", message: "Your edits won’t be saved.", confirmLabel: "Discard", cancelLabel: "Keep editing", destructive: true });
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validatePerson(v: PersonFormValues): PersonFormErrors {
  const errors: PersonFormErrors = {};
  if (!v.displayName.trim()) errors.displayName = "Add a name";
  if (v.email.trim() && !EMAIL.test(v.email.trim())) errors.email = "That doesn’t look like an email address";
  if (v.website.trim() && /\s/.test(v.website.trim())) errors.website = "A web address can’t contain spaces";
  return errors;
}
