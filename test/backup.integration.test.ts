/**
 * A backup, locked, opened and restored, holds exactly what the owner had. LOCAL database; every
 * change is rolled back.
 * Opt-in: TEST_DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres pnpm test
 */
import { randomUUID } from "node:crypto";
import { generateIdentity, identityToRecipient } from "age-encryption";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { Backup } from "@/lib/backup/dump";
import { BACKUP_TABLES } from "@/lib/backup/tables";

const url = process.env.TEST_DATABASE_URL;
const local = !!url && /@(127\.0\.0\.1|localhost)[:/]/.test(url);
if (local) process.env.DATABASE_URL = url;

/** The private Blob store, in memory. */
const store = vi.hoisted(() => ({ files: new Map<string, Buffer>(), down: false }));
vi.mock("@vercel/blob", () => ({
  put: async (path: string, body: Buffer, opts: { access: string }) => {
    if (store.down) throw new Error("Store unavailable");
    if (opts.access !== "private") throw new Error("Backups must be private");
    if (store.files.has(path)) throw new Error("This blob already exists");
    store.files.set(path, body);
  },
  head: async (path: string) => ({ size: store.files.get(path)!.length }),
  list: async ({ prefix }: { prefix: string }) => ({ blobs: [...store.files.keys()].filter((p) => p.startsWith(prefix)).map((p) => ({ pathname: p, url: p })) }),
  del: async (paths: string[]) => paths.forEach((p) => store.files.delete(p)),
}));

/** Owner tables a backup leaves out on purpose (see src/lib/backup/tables.ts). */
const LEFT_OUT = ["api_tokens", "audit_log", "connections", "mfa_recovery_codes", "oauth_client_grants", "push_subscriptions", "webauthn_credentials"];

const sorted = (b: Backup) => ({
  profile: b.profile,
  tables: Object.fromEntries(Object.entries(b.tables).map(([t, rows]) => [t, rows.map((r) => JSON.stringify(r)).sort()])),
});

describe.skipIf(!local)("backup and restore (local database)", () => {
  const load = async () => {
    const [{ db }, dump, seal, { inTransaction }] = await Promise.all([
      import("@/lib/db"),
      import("@/lib/backup/dump"),
      import("@/lib/backup/seal"),
      import("@/lib/data/import-shared"),
    ]);
    return { db, ...dump, ...seal, inTransaction };
  };
  let m: Awaited<ReturnType<typeof load>>;
  let ownerId = "";

  beforeAll(async () => {
    m = await load();
    const [owner] = (await m.db.execute(sql`select id from profiles limit 1`)) as unknown as { id: string }[];
    if (!owner) throw new Error("No owner yet: run `pnpm bootstrap` first");
    ownerId = owner.id;
  });

  it("covers every table that holds the owner's data", async () => {
    const rows = (await m.db.execute(sql`select table_name as t from information_schema.columns where table_schema = 'public' and column_name = 'owner_id'`)) as unknown as { t: string }[];
    expect(rows.map((r) => r.t).sort()).toEqual([...BACKUP_TABLES, ...LEFT_OUT].sort());
  });

  it("brings everything back exactly as it was", async () => {
    const identity = await generateIdentity();
    await m.inTransaction(m.db, false, async (tx) => {
      // An owner of its own, so other tests' rows stay out of it.
      const me = randomUUID();
      const [a, b, city, list, chat] = Array.from({ length: 5 }, () => randomUUID());
      await tx.execute(sql`update app_settings set value = 'backup@example.com' where key = 'allowed_email'`);
      await tx.execute(sql`insert into auth.users (id, email) values (${me}, 'backup@example.com')`);
      await tx.execute(sql`insert into locations (id, owner_id, name, country, country_code, lat, lng) values (${city}, ${me}, 'Ljubljana', 'Slovenia', 'SI', 46.05, 14.5)`);
      await tx.execute(sql`update profiles set home_location_id = ${city}, digest_hour = 9 where id = ${me}`);
      await tx.execute(sql`
        insert into people (id, owner_id, display_name, introduced_by_id, home_location_id, stage) values
          (${a}, ${me}, 'Žiga "A" Test 🌍', ${b}, ${city}, 'network'), (${b}, ${me}, 'B Test', ${a}, null, 'to_meet')`);
      await tx.execute(sql`insert into notes (owner_id, person_id, occurred_at) values (${me}, ${a}, '2021-05-05')`);
      // A deleted note no longer counts as "last in touch", but the trigger on notes would count it.
      await tx.execute(sql`insert into notes (owner_id, person_id, occurred_at, deleted_at) values (${me}, ${a}, '2024-05-05', now())`);
      await tx.execute(sql`update people set last_interaction_at = '2021-05-05' where id = ${a}`);
      await tx.execute(sql`insert into reminders (owner_id, person_id, due_at) values (${me}, ${a}, '2031-05-05')`);
      await tx.execute(sql`insert into lists (id, owner_id, name) values (${list}, ${me}, 'Lisbon')`);
      await tx.execute(sql`insert into person_lists (owner_id, person_id, list_id) values (${me}, ${b}, ${list})`);
      await tx.execute(sql`insert into chat_threads (id, owner_id) values (${chat}, ${me})`);

      const before = await m.dumpOwner(tx, me);
      expect(before.tables.people).toHaveLength(2);
      const file = await m.seal(before, await identityToRecipient(identity));
      expect(Buffer.from(file).includes("B Test")).toBe(false);

      await tx.execute(sql`update people set display_name = 'Lost' where owner_id = ${me}`);
      await tx.execute(sql`delete from locations where owner_id = ${me}`);
      const counts = await m.restoreOwner(tx, me, await m.open(file, identity));
      expect(counts).toMatchObject({ people: 2, notes: 2, person_lists: 1, chat_threads: 1 });
      expect(sorted(await m.dumpOwner(tx, me))).toEqual(sorted(before));
    });
  });

  it("tests a restore without moving the import log's counter back", async () => {
    const counter = async () => ((await m.db.execute(sql`select last_value from import_commit_log_id_seq`)) as unknown as { last_value: string }[])[0]!.last_value;
    await m.db.execute(sql`select setval('import_commit_log_id_seq', last_value + 5) from import_commit_log_id_seq`);
    const before = await counter();
    const empty: Backup = { ...(await m.dumpOwner(m.db, ownerId)), tables: {} };
    await m.inTransaction(m.db, false, (tx) => m.restoreOwner(tx, randomUUID(), empty));
    expect(Number(await counter())).toBeGreaterThanOrEqual(Number(before));
  });

  it("can't be opened with another key", async () => {
    const file = await m.seal(await m.dumpOwner(m.db, ownerId), await identityToRecipient(await generateIdentity()));
    await expect(m.open(file, await generateIdentity())).rejects.toThrow();
  });

  describe("the nightly run", () => {
    const stateKey = () => `backup:${ownerId}`;
    const forget = () => m.db.execute(sql`delete from app_settings where key = ${stateKey()}`);
    let b: typeof import("@/lib/data/backups");
    const DAY = 86_400_000;

    beforeAll(async () => {
      b = await import("@/lib/data/backups");
      await forget();
    });
    afterAll(forget);

    it("does nothing until backups are on", async () => {
      expect(await b.runBackups()).toEqual([]);
      expect(await b.backupStatus(ownerId)).toMatchObject({ on: false, last: null, late: false });
    });

    it("saves a file only the owner's key opens, and clears old ones", async () => {
      const identity = await generateIdentity();
      const recipient = await identityToRecipient(identity);
      const start = Date.parse("2026-05-10T02:20:00Z");
      for (let i = 0; i < 32; i++) await b.runBackup(ownerId, { recipient: i ? undefined : recipient, now: new Date(start + i * DAY) });
      const names = [...store.files.keys()].map((p) => p.split("/").at(-1)!.slice(0, 10));
      expect(names).toHaveLength(31);
      expect(names).toContain("2026-05-10");
      expect(names).not.toContain("2026-05-11");

      const opened = await m.open([...store.files.values()].at(-1)!, identity);
      const status = await b.backupStatus(ownerId, start + 31 * DAY);
      expect(status).toMatchObject({ on: true, error: null, late: false, last: { people: opened.tables.people!.filter((p) => p.stage === "network" && !p.deleted_at).length, notes: opened.tables.notes!.length } });
      expect((await b.backupStatus(ownerId, start + 34 * DAY)).late).toBe(true);
    });

    it("says so when it fails, keeps what it has, and recovers", async () => {
      const before = store.files.size;
      store.down = true;
      expect(await b.runBackups()).toEqual([{ ok: false, error: "Store unavailable" }]);
      expect(await b.backupStatus(ownerId)).toMatchObject({ error: "Store unavailable", last: { at: expect.any(String) } });
      expect(store.files.size).toBe(before);
      store.down = false;
      expect(await b.runBackups()).toEqual([{ ok: true }]);
      expect((await b.backupStatus(ownerId)).error).toBeNull();
    });

    it("changes the key only once a backup with the new one is in", async () => {
      const [old, fresh] = [await generateIdentity(), await generateIdentity()];
      const opensWith = (identity: string) => m.open([...store.files.values()].at(-1)!, identity);
      await b.runBackup(ownerId, { recipient: await identityToRecipient(old), now: new Date("2027-01-01") });
      store.down = true;
      await expect(b.runBackup(ownerId, { recipient: await identityToRecipient(fresh), now: new Date("2027-01-02") })).rejects.toThrow("Store unavailable");
      store.down = false;
      await b.runBackup(ownerId, { now: new Date("2027-01-03") });
      await expect(opensWith(old)).resolves.toBeTruthy();
      await b.runBackup(ownerId, { recipient: await identityToRecipient(fresh), now: new Date("2027-01-04") });
      await b.runBackup(ownerId, { now: new Date("2027-01-05") });
      await expect(opensWith(fresh)).resolves.toBeTruthy();
    });

    it("never replaces an earlier backup, nor saves an account that lost everyone", async () => {
      const at = (h: number) => ({ now: new Date(Date.UTC(2027, 1, 1, h)) });
      await b.runBackup(ownerId, at(2));
      await b.runBackup(ownerId, at(11));
      expect([...store.files.keys()].filter((p) => p.includes("2027-02-01"))).toHaveLength(2);

      await m.db.execute(sql`update app_settings set value = jsonb_set(value::jsonb, '{last,people}', '5')::text where key = ${stateKey()}`);
      const dump = vi.spyOn(await import("@/lib/backup/dump"), "dumpOwner").mockResolvedValue({ ...(await m.dumpOwner(m.db, ownerId)), tables: { people: [], notes: [] } });
      const files = store.files.size;
      await expect(b.runBackup(ownerId, at(12))).rejects.toThrow("no people left");
      expect(store.files.size).toBe(files);
      dump.mockRestore();
    });
  });
});
