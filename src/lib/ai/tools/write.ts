import "server-only";
import { z } from "zod";
import { CIRCLES, NOTE_KINDS, WARMTH } from "@/lib/constants";
import { createActivity } from "@/lib/data/activities";
import { createList, listLists, updateList, type ListWriteResult } from "@/lib/data/lists";
import { searchCities } from "@/lib/data/locations";
import { createNote } from "@/lib/data/notes";
import { createPerson, getPerson, searchPeople, updatePerson } from "@/lib/data/people";
import { completeReminder, createReminder, reminderPersonId } from "@/lib/data/reminders";
import { approachPerson, meetPerson } from "@/lib/data/to-meet";
import { calendarDay, personInput, personPatch, reminderInput, type LocationInput } from "@/lib/schemas";
import { normalizeForSearch } from "@/components/ui/search";
import { localDate } from "@/lib/time/zoned";
import { defineOp, noteSourceOf, sourceOf, ToolError, type ToolCtx } from "./registry";
import { day, forgetNames, idsFor, names, parseDate, resolvePersonId } from "./shared";
import { resolveDue } from "./time";

/**
 * Write operations. They need the `network:write` scope, are audited and rate-limited by the
 * registry, and stamp what they create with `source_kind` (chat | mcp) and `source_ref` (client).
 * Nothing here deletes.
 */

const personRef = {
  personId: z.string().uuid().optional().describe("The person's id (preferred)"),
  personName: z.string().min(1).max(200).optional().describe("Full name, when you don't have the id"),
};
const shortText = (max: number) => z.string().max(max);

/** Resolves a city name to a location via the cities dataset (best match, as in the city picker). */
async function cityLocation(ownerId: string, city: string): Promise<LocationInput> {
  const [c] = await searchCities(city, 1, ownerId);
  if (!c) throw new ToolError("invalid_input", `Unknown city: ${city}.`, "Use the city's common English or local name, e.g. \"Lisbon\".");
  return { cityId: c.id, name: c.name, admin: c.admin, country: c.country, countryCode: c.countryCode, lat: c.lat, lng: c.lng, timezone: c.timezone };
}

/** Ids for activity or list names, creating the ones that don't exist yet (idempotent by name). */
async function idsCreating(ctx: ToolCtx, kind: "activities" | "lists", values: readonly string[] = []): Promise<string[]> {
  if (!values.length) return [];
  const n = await names(ctx);
  const ids: string[] = [];
  for (const v of values) {
    try {
      ids.push(...(idsFor([v], n[kind], kind) ?? []));
    } catch {
      const row = kind === "lists" ? savedList(await createList(ctx.ownerId, { name: v })) : await createActivity(ctx.ownerId, { name: v }).then((r) => (r.status === "ok" ? r.activity : null));
      if (!row) throw new ToolError("invalid_input", `Can't create activity “${v}”.`);
      forgetNames(ctx);
      ids.push(row.id);
    }
  }
  return [...new Set(ids)];
}

function savedList(r: ListWriteResult) {
  if (r.status === "ok") return r.list;
  throw new ToolError(r.status === "not_found" ? "not_found" : "invalid_input", "message" in r ? r.message : "That list no longer exists.");
}

/** Ids to take off a person; names that don't exist are a no-op. */
const idsRemoving = (values: readonly string[] | undefined, map: Map<string, string>, kind: string) =>
  new Set(
    (values ?? []).flatMap((v) => {
      try {
        return idsFor([v], map, kind) ?? [];
      } catch {
        return [];
      }
    }),
  );

/** The validation message of a schema parse, as a ToolError. */
function parseOrThrow<T>(schema: z.ZodType<T>, value: unknown): T {
  const r = schema.safeParse(value);
  if (!r.success) throw new ToolError("invalid_input", r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  return r.data;
}

export const addNoteOp = defineOp({
  name: "add_note",
  title: "Add note",
  description:
    "Add a note to a person's timeline — use when the user asks to note, log or remember something about someone (a meeting, call, message or fact). Write the note in the user's words and language. If the person is ambiguous, ask first.",
  access: "write",
  input: z.object({
    ...personRef,
    text: z.string().trim().min(1).max(20_000).describe("The note (markdown allowed)"),
    kind: z.enum(NOTE_KINDS).default("note").describe("meeting, call, message or note"),
    occurredAt: z.string().max(40).optional().describe("When it happened (YYYY-MM-DD or ISO date-time); default now"),
    title: shortText(200).optional(),
  }),
  async run(ctx, input) {
    const person = await resolvePersonId(ctx, input);
    const when = parseDate(input.occurredAt, "occurredAt") ?? new Date();
    const note = await addNote(ctx, person.id, input.text, input.kind, when, input.title?.trim() || null);
    return { ok: true, noteId: note.id, person: person.name, personId: person.id, date: day(note.occurredAt, ctx.timezone), url: `/people/${person.id}/notes/${note.id}` };
  },
  audit: (r) => ({ entity: "note", entityId: r.noteId }),
});

const personFields = {
  headline: shortText(200).optional().describe("Role / one-line description"),
  company: shortText(200).optional(),
  city: shortText(120).optional().describe("Home city; resolved automatically"),
  metContext: shortText(2000).optional().describe("How/where you met"),
  metOn: calendarDay.optional().describe("YYYY-MM-DD"),
  warmth: z.enum(WARMTH).optional(),
  circle: z.enum(CIRCLES).optional(),
  email: shortText(200).optional(),
  phone: shortText(60).optional(),
  linkedin: shortText(300).optional(),
  x: shortText(200).optional().describe("X (Twitter) handle or profile URL"),
  instagram: shortText(200).optional(),
  website: shortText(300).optional(),
  birthday: calendarDay.optional().describe("YYYY-MM-DD"),
  howICanHelp: shortText(2000).optional(),
  whatICanAsk: shortText(2000).optional(),
};

const names60 = z.array(z.string().trim().min(1).max(60)).max(30);
const newPersonFields = {
  name: z.string().min(1).max(200),
  ...personFields,
  categories: z.array(z.string().max(80)).max(20).optional().describe("Category names or ids"),
  tags: names60.optional(),
  lists: names60.optional().describe("Lists to put them on, e.g. [\"Lisbon\"]; created if new"),
  introducedBy: z.string().uuid().optional().describe("Id of the person who introduced them"),
  allowDuplicate: z.boolean().default(false),
};
type NewPerson = Omit<z.output<z.ZodObject<typeof newPersonFields>>, "metOn"> & { metOn?: string };

/** Shared by create_person and add_person_to_meet. */
async function addPerson(ctx: ToolCtx, input: NewPerson, extra: Record<string, unknown>) {
  if (!input.allowDuplicate) {
    const { items } = await searchPeople(ctx.ownerId, { q: input.name, stage: "any" }, { limit: 5 });
    const twin = items.find((p) => normalizeForSearch(p.displayName) === normalizeForSearch(input.name));
    if (twin) {
      throw new ToolError(
        "invalid_input",
        `${twin.displayName} already exists (id ${twin.id}${twin.stage === "to_meet" ? ", someone they want to meet" : ", already in the network"}).`,
        "Use update_person for that person, or pass allowDuplicate: true if this is someone else.",
      );
    }
  }
  const n = await names(ctx);
  const data = parseOrThrow(personInput, {
    displayName: input.name,
    headline: input.headline,
    company: input.company,
    homeLocation: input.city ? await cityLocation(ctx.ownerId, input.city) : null,
    metContext: input.metContext,
    metAt: input.metOn,
    warmth: input.warmth ?? "active",
    circle: input.circle,
    email: input.email,
    phone: input.phone,
    linkedin: input.linkedin,
    xHandle: input.x,
    instagram: input.instagram,
    website: input.website,
    birthday: input.birthday,
    howICanHelp: input.howICanHelp,
    whatICanAsk: input.whatICanAsk,
    introducedById: input.introducedBy,
    categoryIds: idsFor(input.categories, n.categories, "categories") ?? [],
    tagNames: input.tags ?? [],
    listIds: await idsCreating(ctx, "lists", input.lists),
    ...extra,
  });
  return createPerson(ctx.ownerId, data, sourceOf(ctx));
}

/** A tool-written note on a person. */
const addNote = (ctx: ToolCtx, personId: string, text: string, kind: (typeof NOTE_KINDS)[number], occurredAt = new Date(), title: string | null = null) =>
  createNote(ctx.ownerId, { personId, title, contentJson: null, contentMd: text, contentText: text, kind, occurredAt: occurredAt.toISOString(), pinned: false, mentionIds: [] }, noteSourceOf(ctx));

export const createPersonOp = defineOp({
  name: "create_person",
  title: "Create person",
  description:
    "Add someone the user already knows to their network. For someone they have only noticed and want to meet, use add_person_to_meet. Only when the user clearly asked to add someone. If someone with the same name already exists this fails with their id (use update_person, or set allowDuplicate when it really is a different person). Categories must exist (see list_taxonomy); new activities and tags are created as needed.",
  access: "write",
  input: z.object({ ...newPersonFields, activities: z.array(z.string().max(60)).max(30).optional().describe("Things you do together, e.g. [\"Hiking\"]") }),
  async run(ctx, input) {
    const person = await addPerson(ctx, input, { activityIds: await idsCreating(ctx, "activities", input.activities) });
    return { ok: true, personId: person.id, name: person.displayName, city: person.homeLocation?.name ?? null, url: `/people/${person.id}` };
  },
  audit: (r) => ({ entity: "person", entityId: r.personId }),
});

export const updatePersonOp = defineOp({
  name: "update_person",
  title: "Update person",
  description:
    "Change a person's details. Only the fields you pass change; pass an empty string to clear a text field. Tags, activities and lists are added/removed incrementally (new ones are created); `categories` replaces the person's categories.",
  access: "write",
  input: z.object({
    ...personRef,
    name: z.string().min(1).max(200).optional().describe("New display name"),
    ...personFields,
    categories: z.array(z.string().max(80)).max(20).optional().describe("Replaces all categories (names or ids)"),
    addTags: z.array(z.string().max(60)).max(30).optional(),
    removeTags: z.array(z.string().max(60)).max(30).optional(),
    addActivities: z.array(z.string().max(60)).max(30).optional(),
    removeActivities: z.array(z.string().max(60)).max(30).optional(),
    addLists: names60.optional().describe("Created if new"),
    removeLists: names60.optional(),
    whyMeet: shortText(2000).optional().describe("Why the user wants to meet them"),
  }),
  async run(ctx, input) {
    const { id } = await resolvePersonId(ctx, input);
    const current = await getPerson(ctx.ownerId, id);
    if (!current) throw new ToolError("not_found", "That person no longer exists.");
    const n = await names(ctx);

    const patch: Record<string, unknown> = {};
    const text = ["headline", "company", "metContext", "email", "phone", "linkedin", "instagram", "website", "howICanHelp", "whatICanAsk"] as const;
    for (const k of text) if (input[k] !== undefined) patch[k] = input[k];
    if (input.name !== undefined) patch.displayName = input.name;
    if (input.x !== undefined) patch.xHandle = input.x;
    if (input.whyMeet !== undefined) patch.meetReason = input.whyMeet;
    if (input.metOn !== undefined) patch.metAt = input.metOn;
    if (input.birthday !== undefined) patch.birthday = input.birthday;
    if (input.warmth) patch.warmth = input.warmth;
    if (input.circle) patch.circle = input.circle;
    if (input.city !== undefined) patch.homeLocation = input.city.trim() ? await cityLocation(ctx.ownerId, input.city) : null;
    if (input.categories) patch.categoryIds = idsFor(input.categories, n.categories, "categories") ?? [];

    if (input.addTags?.length || input.removeTags?.length) {
      const drop = new Set((input.removeTags ?? []).map(normalizeForSearch));
      patch.tagNames = [...current.tags.map((t) => t.name), ...(input.addTags ?? [])].filter((t) => !drop.has(normalizeForSearch(t)));
    }
    if (input.addActivities?.length || input.removeActivities?.length) {
      const remove = idsRemoving(input.removeActivities, n.activities, "activities");
      patch.activityIds = [...current.activityIds, ...(await idsCreating(ctx, "activities", input.addActivities))].filter((a) => !remove.has(a));
    }
    if (input.addLists?.length || input.removeLists?.length) {
      const remove = idsRemoving(input.removeLists, n.lists, "lists");
      patch.listIds = [...current.listIds, ...(await idsCreating(ctx, "lists", input.addLists))].filter((l) => !remove.has(l));
    }

    const changed = Object.keys(patch);
    if (!changed.length) throw new ToolError("invalid_input", "Nothing to change.", "Pass at least one field to update.");
    const updated = await updatePerson(ctx.ownerId, id, parseOrThrow(personPatch, patch));
    if (!updated) throw new ToolError("not_found", "That person no longer exists.");
    return {
      ok: true,
      personId: updated.id,
      name: updated.displayName,
      changed,
      tags: updated.tags.map((t) => t.name),
      activities: updated.activityIds.map((a) => n.activities.get(a)).filter(Boolean),
      categories: updated.categories.map((c) => c.name),
      url: `/people/${updated.id}`,
    };
  },
  audit: (r) => ({ entity: "person", entityId: r.personId }),
});

function futureDue(input: { dueAt?: string; inDays?: number }, ctx: ToolCtx): Date {
  const due = resolveDue({ dueAt: input.dueAt, inDays: input.inDays }, ctx.timezone);
  if (!due) throw new ToolError("invalid_input", "The date must be like 2026-11-03, or an ISO date-time.");
  if (due.getTime() < Date.now() - 86_400_000) throw new ToolError("invalid_input", "That date is in the past.", "Pick a future date.");
  return due;
}

export const createFollowupOp = defineOp({
  name: "create_followup",
  title: "Create follow-up",
  description:
    "Schedule a follow-up reminder for a person (the owner gets it in the daily email and on Home). Give dueAt (YYYY-MM-DD → 09:00 local, or an ISO date-time) or inDays from today. Convert relative phrases yourself (\"in 3 months\" → inDays: 90).",
  access: "write",
  input: z.object({
    ...personRef,
    dueAt: z.string().max(40).optional(),
    inDays: z.number().int().min(0).max(3650).optional(),
    message: z.string().min(1).max(500).describe("What to follow up about"),
    recurrence: z.enum(["none", "monthly", "quarterly", "semiannual", "yearly"]).default("none"),
  }),
  async run(ctx, input) {
    if (!input.dueAt && input.inDays === undefined) throw new ToolError("invalid_input", "Give dueAt or inDays.");
    const due = futureDue(input, ctx);
    const person = await resolvePersonId(ctx, input);
    const reminder = await createReminder(ctx.ownerId, parseOrThrow(reminderInput, { personId: person.id, dueAt: due.toISOString(), message: input.message, recurrence: input.recurrence }));
    if (!reminder) throw new ToolError("not_found", "That person no longer exists.");
    return { ok: true, followUpId: reminder.id, person: person.name, personId: person.id, due: day(reminder.dueAt, ctx.timezone), recurrence: reminder.recurrence };
  },
  audit: (r) => ({ entity: "reminder", entityId: r.followUpId }),
});

export const completeFollowupOp = defineOp({
  name: "complete_followup",
  title: "Complete follow-up",
  description:
    "Mark a follow-up as done (ids come from due_followups or get_person); it is kept in the person's follow-up history. Pass `note` when the user says what they sent or talked about: it is saved as a note on the person and linked to this entry. Recurring follow-ups roll forward to their next date instead of closing.",
  access: "write",
  input: z.object({
    followUpId: z.string().uuid(),
    note: z.string().trim().min(1).max(20_000).optional().describe("What the user sent or talked about (markdown allowed)"),
    kind: z.enum(NOTE_KINDS).default("message").describe("For the note: message, call, meeting or note"),
  }),
  async run(ctx, input) {
    const target = await reminderPersonId(ctx.ownerId, input.followUpId);
    if (!target) throw new ToolError("not_found", "No follow-up with that id.", "Use due_followups to list open follow-ups.");
    const note = input.note ? await addNote(ctx, target, input.note, input.kind) : null;
    const r = await completeReminder(ctx.ownerId, input.followUpId, { noteId: note?.id ?? null, via: "assistant" });
    if (!r) throw new ToolError("not_found", "No follow-up with that id.", "Use due_followups to list open follow-ups.");
    return {
      ok: true,
      followUpId: r.id,
      person: r.person.displayName,
      status: r.status,
      ...(r.status === "pending" ? { nextDue: day(r.dueAt, ctx.timezone) } : {}),
      ...(note ? { noteId: note.id } : {}),
    };
  },
  audit: (r) => ({ entity: "reminder", entityId: r.followUpId }),
});

export const addPersonToMeetOp = defineOp({
  name: "add_person_to_meet",
  title: "Add person to meet",
  description:
    "Put someone the user wants to meet, approach or invite for coffee on their To meet list: people noticed on LinkedIn or X, or recommended, whom they haven't met. They stay out of the network until mark_met. Say why in `why` (specific: what they do, what to talk about) and link their profile. Put them on a list (usually a city, e.g. \"Lisbon\"): while the user is there, the list brings a few people up every day. Give approachOn or inDays only for a specific date.",
  access: "write",
  input: z.object(newPersonFields).omit({ metOn: true }).extend({
    why: z.string().trim().min(1).max(2000).describe("Why the user wants to meet them; shown when it's time to approach them"),
    approachOn: z.string().max(40).optional().describe("Day to approach them (YYYY-MM-DD)"),
    inDays: z.number().int().min(0).max(3650).optional(),
  }),
  async run(ctx, input) {
    const due = input.approachOn || input.inDays !== undefined ? futureDue({ dueAt: input.approachOn, inDays: input.inDays }, ctx) : null;
    const person = await addPerson(ctx, input, { stage: "to_meet", meetReason: input.why });
    if (due) await createReminder(ctx.ownerId, { personId: person.id, dueAt: due.toISOString(), message: null, recurrence: "none" });
    return { ok: true, personId: person.id, name: person.displayName, approachOn: day(due, ctx.timezone), url: `/people/${person.id}` };
  },
  audit: (r) => ({ entity: "person", entityId: r.personId }),
});

export const markApproachedOp = defineOp({
  name: "mark_approached",
  title: "Mark approached",
  description:
    "Record that the user reached out to someone (sent a message, invited them). Closes their open follow-up if there is one and keeps it in their history. Pass `note` with what was sent. When they have actually met, use mark_met.",
  access: "write",
  input: z.object({ ...personRef, note: z.string().trim().min(1).max(20_000).optional().describe("What the user sent"), kind: z.enum(NOTE_KINDS).default("message") }),
  async run(ctx, input) {
    const person = await resolvePersonId(ctx, input);
    const note = input.note ? await addNote(ctx, person.id, input.note, input.kind) : null;
    await approachPerson(ctx.ownerId, person.id, { noteId: note?.id, via: "assistant" });
    return { ok: true, personId: person.id, name: person.name, url: `/people/${person.id}` };
  },
  audit: (r) => ({ entity: "person", entityId: r.personId }),
});

export const markMetOp = defineOp({
  name: "mark_met",
  title: "Mark met",
  description:
    "The user met someone from their To meet list: moves them into the network, with everything recorded so far. Only when they say they met. Pass `note` with what they talked about.",
  access: "write",
  input: z.object({
    ...personRef,
    metOn: calendarDay.optional().describe("YYYY-MM-DD; default today"),
    note: z.string().trim().min(1).max(20_000).optional().describe("What they talked about"),
  }),
  async run(ctx, input) {
    if (input.metOn && input.metOn > localDate(new Date(), ctx.timezone)) throw new ToolError("invalid_input", "metOn is in the future.", "Mark them met once it has happened.");
    const { id } = await resolvePersonId(ctx, input);
    const before = await getPerson(ctx.ownerId, id);
    if (before?.stage === "network") throw new ToolError("invalid_input", `${before.displayName} is already in the network.`, "Use add_note to record the meeting.");
    const person = await meetPerson(ctx.ownerId, id, input.metOn);
    if (!person) throw new ToolError("not_found", "That person no longer exists.");
    if (input.note) await addNote(ctx, id, input.note, "meeting", input.metOn ? parseDate(input.metOn, "metOn") : undefined);
    return { ok: true, personId: id, name: person.displayName, metOn: person.metAt, url: `/people/${id}` };
  },
  audit: (r) => ({ entity: "person", entityId: r.personId }),
});

export const saveListOp = defineOp({
  name: "save_list",
  title: "Save list",
  description:
    "Create a list, or change the one with this name. Lists hold any set of people, contacts and people to meet alike (a city, a topic). `from`/`until` are the days the user is there (\"I'm in Ljubljana 20 Dec to 5 Jan\"): while it is on, the people on it come up in the app and the daily e-mail. Leave `until` out for open-ended; pass an empty string to clear a date. Add people with update_person (addLists).",
  access: "write",
  input: z.object({
    name: z.string().trim().min(1).max(60),
    newName: z.string().trim().min(1).max(60).optional(),
    emoji: shortText(16).optional(),
    from: calendarDay.or(z.literal("")).optional().describe("First day, YYYY-MM-DD"),
    until: calendarDay.or(z.literal("")).optional().describe("Last day, YYYY-MM-DD"),
  }),
  async run(ctx, input) {
    const existing = (await listLists(ctx.ownerId)).find((l) => normalizeForSearch(l.name) === normalizeForSearch(input.name));
    const text = (v: string | undefined) => (v === undefined ? undefined : v || null);
    const fields = { emoji: text(input.emoji), startsOn: text(input.from), endsOn: text(input.until ?? (input.from ? "" : undefined)) };
    const list = savedList(existing ? await updateList(ctx.ownerId, existing.id, { ...fields, name: input.newName }) : await createList(ctx.ownerId, { ...fields, name: input.newName ?? input.name }));
    forgetNames(ctx);
    return { ok: true, listId: list.id, name: list.name, from: list.startsOn, until: list.endsOn, people: list.count, url: `/to-meet?list=${list.id}` };
  },
  audit: (r) => ({ entity: "list", entityId: r.listId }),
});

export const WRITE_OPS = [addNoteOp, createPersonOp, updatePersonOp, createFollowupOp, completeFollowupOp, addPersonToMeetOp, markApproachedOp, markMetOp, saveListOp] as const;
