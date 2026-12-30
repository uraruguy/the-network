/**
 * The path from "want to meet" to "in my network", for the owner of a LOCAL database. Cleans up after itself.
 * Opt-in: TEST_DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres pnpm test
 */
import { randomUUID } from "node:crypto";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { ToolCtx } from "@/lib/ai/tools";
import { noteInput, personInput } from "@/lib/schemas";

const url = process.env.TEST_DATABASE_URL;
const local = !!url && /@(127\.0\.0\.1|localhost)[:/]/.test(url);
if (local) process.env.DATABASE_URL = url;


describe.skipIf(!local)("to meet (local database)", () => {
  const sql = postgres(url ?? "", { max: 1 });
  const load = async () => {
    const [people, toMeet, lists, notes, reminders, digest, profile, tools, { localDate }] = await Promise.all([
      import("@/lib/data/people"),
      import("@/lib/data/to-meet"),
      import("@/lib/data/lists"),
      import("@/lib/data/notes"),
      import("@/lib/data/reminders"),
      import("@/lib/data/digest"),
      import("@/lib/data/profile"),
      import("@/lib/ai/tools"),
      import("@/lib/time/zoned"),
    ]);
    return { ...people, ...toMeet, ...lists, ...notes, ...reminders, ...digest, ...profile, ...tools, localDate };
  };
  let m: Awaited<ReturnType<typeof load>>;
  let ownerId = "";
  let TZ = "";
  const made: { people: string[]; lists: string[] } = { people: [], lists: [] };
  const list = async (input: Parameters<typeof m.createList>[1]) => {
    const res = await m.createList(ownerId, input);
    if (res.status !== "ok") throw new Error(res.status);
    made.lists.push(res.list.id);
    return res.list;
  };
  const person = async (name: string, listIds: string[] = []) => {
    const id = randomUUID();
    await m.createPerson(ownerId, { ...personInput.parse({ id, displayName: name, meetReason: `Why ${name}`, listIds }), stage: "to_meet" });
    made.people.push(id);
    return id;
  };
  const stepOf = async (id: string) => (await m.approachPlan(ownerId, TZ)).find((a) => a.person.id === id)?.step;
  const run = async (name: string, input: object) => {
    const ctx: ToolCtx = { ownerId, scopes: ["network:read", "network:write"], actor: { via: "mcp", client: "Scout", credential: "pat:t" }, timezone: TZ };
    return m.runOp(m.OPS.find((o) => o.name === name)!, ctx, input);
  };

  beforeAll(async () => {
    m = await load();
    const [owner] = await sql`select id from profiles limit 1`;
    if (!owner) throw new Error("No owner yet: run `pnpm bootstrap` first");
    ownerId = owner.id;
    TZ = await m.ownerTimeZone(ownerId);
  });
  afterAll(async () => {
    await sql`delete from people where id = any(${made.people})`;
    await sql`delete from lists where id = any(${made.lists})`;
    await sql`delete from audit_log where entity_id = any(${[...made.people, ...made.lists]})`;
    await sql.end();
  });

  it("keeps people to meet out of the network until you've met", async () => {
    // Retried: suites running alongside add and remove people too.
    const countsNetworkOnly = () =>
      vi.waitFor(async () => {
        const [stats, [row]] = await Promise.all([m.getStats(ownerId), sql`select count(*)::int as n from people where owner_id = ${ownerId} and deleted_at is null and stage = 'network'`]);
        expect(stats.people).toBe(row!.n);
      }, 5000);
    const id = await person("Ana Example");
    await countsNetworkOnly();
    expect((await m.getPerson(ownerId, id))!.stage).toBe("to_meet");

    await m.meetPerson(ownerId, id, "2026-01-10");
    const met = (await m.getPerson(ownerId, id))!;
    expect(met).toMatchObject({ stage: "network", metAt: "2026-01-10", meetReason: "Why Ana Example" });
    expect(met.joinedAt).not.toBeNull();
    await countsNetworkOnly();
  });

  it("logs an approach once, on the open follow-up or on its own", async () => {
    const id = await person("Ben Example");
    const completionId = randomUUID();
    await m.approachPerson(ownerId, id, { completionId });
    await m.approachPerson(ownerId, id, { completionId });
    expect((await m.getPerson(ownerId, id))!.historyCount).toBe(1);
    expect(await stepOf(id)).toBe("waiting");

    await m.postponeApproach(ownerId, id, 7);
    expect(await stepOf(id)).toBe("planned");
    await m.approachPerson(ownerId, id);
    const after = (await m.getPerson(ownerId, id))!;
    expect(after.historyCount).toBe(2);
    expect(after.nextFollowupAt).toBeNull();
  });

  it("undoes meeting someone, follow-ups included", async () => {
    const id = await person("Cleo Example");
    await m.postponeApproach(ownerId, id, 3);
    const due = (await m.getPerson(ownerId, id))!.nextFollowupAt;
    await m.meetPerson(ownerId, id);
    await m.meetPerson(ownerId, id, "2020-01-01");
    expect((await m.getPerson(ownerId, id))!).toMatchObject({ nextFollowupAt: null, metAt: m.localDate(new Date(), TZ) });
    await m.unmeetPerson(ownerId, id);
    expect((await m.getPerson(ownerId, id))!).toMatchObject({ stage: "to_meet", joinedAt: null, metAt: null, nextFollowupAt: due });
  });

  it("gives a contact their last contact back when 'In touch' is undone", async () => {
    const id = await person("Finn Example");
    await m.meetPerson(ownerId, id, "2026-06-01");
    const before = (await m.getPerson(ownerId, id))!.lastInteractionAt;
    const completionId = randomUUID();
    const note = await m.createNote(ownerId, noteInput.parse({ personId: id, contentText: "Hi", occurredAt: new Date().toISOString() }));
    await m.approachPerson(ownerId, id, { completionId, noteId: note.id });
    expect((await m.getPerson(ownerId, id))!.lastInteractionAt).not.toEqual(before);
    await m.deleteHistoryEntry(ownerId, completionId);
    await m.deleteNote(ownerId, note.id);
    const after = (await m.getPerson(ownerId, id))!.lastInteractionAt!;
    expect(m.localDate(after, TZ)).toBe("2026-06-01");
  });

  it("never dates a meeting in the future", async () => {
    const id = await person("Gail Example");
    expect((await m.meetPerson(ownerId, id, "2099-01-01"))!.metAt).toBe(m.localDate(new Date(), TZ));
  });

  it("puts someone off once, however often the button is pressed", async () => {
    const id = await person("Hal Example");
    const reminderId = randomUUID();
    await Promise.all([m.postponeApproach(ownerId, id, 7, reminderId), m.postponeApproach(ownerId, id, 7, reminderId)]);
    expect((await m.getPerson(ownerId, id))!.reminders).toHaveLength(1);
    await m.completeReminder(ownerId, reminderId);
    await m.postponeApproach(ownerId, id, 7, reminderId);
    expect((await m.getPerson(ownerId, id))!.reminders).toHaveLength(1);
  });

  it("restores the last contact with the note that was it, however it was deleted", async () => {
    const id = await person("Jo Example");
    const last = async () => m.localDate((await m.getPerson(ownerId, id))!.lastInteractionAt!, TZ);
    const add = (occurredAt: string) => m.createNote(ownerId, noteInput.parse({ personId: id, contentText: "Hi", occurredAt }));
    await add("2026-01-01T12:00:00Z");
    const recent = await add("2026-11-20T12:00:00Z");
    await m.deleteNote(ownerId, recent.id);
    expect(await last()).toBe("2026-01-01");
    await m.restoreNote(ownerId, recent.id);
    expect(await last()).toBe("2026-11-20");
    await m.updateNote(ownerId, recent.id, { contentText: "", contentMd: "", title: null });
    expect(await last()).toBe("2026-01-01");
    await m.upsertNote(ownerId, recent.id, { restore: true });
    expect(await last()).toBe("2026-11-20");
  });

  it("saves a trip on a list made earlier in the same chat turn, and starts the next one open-ended", async () => {
    const turn: ToolCtx = { ownerId, scopes: ["network:read", "network:write"], actor: { via: "chat", client: "chat", credential: "session" }, timezone: TZ };
    const call = (name: string, input: object) => m.runOp(m.OPS.find((o) => o.name === name)!, turn, input);
    await call("list_taxonomy", {});
    await call("add_person_to_meet", { name: "Ida Example", why: "Paints", lists: ["Testport"] });
    const [row] = await sql`select id from people where owner_id = ${ownerId} and display_name = 'Ida Example'`;
    const [port] = await sql`select id from lists where owner_id = ${ownerId} and name = 'Testport'`;
    made.people.push(row!.id);
    made.lists.push(port!.id);
    expect(await call("save_list", { name: "Testport", from: "2027-01-03", until: "2027-01-10" })).toMatchObject({ data: { from: "2027-01-03", until: "2027-01-10" } });
    expect(await call("save_list", { name: "Testport", from: "2027-03-01" })).toMatchObject({ data: { from: "2027-03-01", until: null } });
    expect(await call("save_list", { name: "Testport", from: "2027-02-30" })).toMatchObject({ ok: false });
    expect(await call("search_people", { lists: ["Testport"], stage: "to_meet" })).toMatchObject({ data: { count: 1 } });
  });

  it("hands out three people a day while a list is on, the same in the e-mail", async () => {
    const today = m.localDate(new Date(), TZ);
    const { id: listId } = await list({ name: "Testville", startsOn: today });
    const ids = [];
    for (const n of [1, 2, 3, 4]) ids.push(await person(`Queue ${n}`, [listId]));
    const plan = (await m.approachPlan(ownerId, TZ)).filter((a) => a.list?.id === listId);
    expect(plan.map((a) => a.step)).toEqual(["today", "today", "today", "next"]);
    await m.approachPerson(ownerId, plan[0]!.person.id);
    expect((await m.approachPlan(ownerId, TZ)).filter((a) => a.list?.id === listId && a.step === "today")).toHaveLength(2);

    expect(await m.updateList(ownerId, listId, { name: "testville", emoji: "🧪" })).toMatchObject({ status: "ok", list: { startsOn: today, count: 4 } });
    expect(await m.createList(ownerId, { name: "TESTVILLE" })).toMatchObject({ status: "ok", created: false, list: { id: listId } });
    expect(await m.updateList(ownerId, listId, { endsOn: "2000-01-01" })).toMatchObject({ status: "invalid" });
    await m.deleteList(ownerId, listId);
    expect((await m.getPerson(ownerId, ids[0]!))!.listIds).toEqual([]);
  });

  it("lets an agent add, approach and convert someone, with a trail", async () => {
    await list({ name: "Testburg" });
    const added = await run("add_person_to_meet", { name: "Dana Example", why: "Runs a founders' dinner", lists: ["Testburg"] });
    expect(added).toMatchObject({ ok: true });
    const [row] = await sql`select id, stage, source_kind, source_ref from people where owner_id = ${ownerId} and display_name = 'Dana Example'`;
    made.people.push(row!.id);
    expect(row).toMatchObject({ stage: "to_meet", source_kind: "mcp", source_ref: "Scout" });
    expect(JSON.stringify(await run("search_people", { query: "Dana", stage: "any" }))).toContain("to_meet");
    expect(await run("save_list", { name: "Testburg", from: m.localDate(new Date(), TZ) })).toMatchObject({ ok: true });
    expect(JSON.stringify(await run("people_to_meet", {}))).toContain("Dana Example");
    expect(await run("mark_approached", { personId: row!.id, note: "Wrote on LinkedIn" })).toMatchObject({ ok: true });
    expect(await run("mark_met", { personId: row!.id })).toMatchObject({ ok: true });
    expect((await m.getPerson(ownerId, row!.id))!).toMatchObject({ stage: "network", historyCount: 1 });
    const trail = await sql`select action from audit_log where owner_id = ${ownerId} and entity_id = ${row!.id}`;
    expect(trail.length).toBeGreaterThanOrEqual(3);
  });

  it("never touches another owner's people", async () => {
    const id = await person("Eve Example");
    const other = randomUUID();
    expect(await m.approachPerson(other, id)).toBeNull();
    expect(await m.meetPerson(other, id)).toBeNull();
    expect(await m.unmeetPerson(other, id)).toBeNull();
    expect((await m.getPerson(ownerId, id))!.stage).toBe("to_meet");
  });
});
