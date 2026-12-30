import "server-only";
import { del, head, list, put } from "@vercel/blob";
import { sql } from "drizzle-orm";
import { dumpOwner } from "@/lib/backup/dump";
import { reasonOf } from "@/lib/backup/reason";
import { expiredBackups } from "@/lib/backup/retention";
import { seal } from "@/lib/backup/seal";
import { db } from "@/lib/db";
import { serverEnv } from "@/lib/env";

/** Older than this and the nightly run has missed at least once. */
const LATE_MS = 50 * 3_600_000;
/** The Blob client retries an outage for minutes; stop before the function is killed (60 s), so the failure gets recorded. */
const STORE_MS = 40_000;

/** `people` counts like the rest of the app: not those still to meet or removed (they are in the file too). */
type Saved = { at: string; size: number; people: number; notes: number };
/** Kept in `app_settings` once the first backup is in; nothing in it is secret (the recipient is a public key). */
type State = { recipient: string; last: Saved; error?: string | null };
export type BackupStatus = { storage: boolean; on: boolean; last: Saved | null; error: string | null; late: boolean };

const stateKey = (ownerId: string) => `backup:${ownerId}`;
const folder = (ownerId: string) => `backups/${ownerId}/`;
const hasStorage = () => !!(serverEnv().BLOB_READ_WRITE_TOKEN || serverEnv().BLOB_STORE_ID);

async function readState(ownerId: string): Promise<State | null> {
  const [row] = await db.execute<{ value: string }>(sql`select value from app_settings where key = ${stateKey(ownerId)}`);
  return row ? JSON.parse(row.value) : null;
}

/** Merged in the database: a key changed while a backup runs stays changed. */
async function patchState(ownerId: string, patch: Partial<State>) {
  await db.execute(sql`
    insert into app_settings (key, value) values (${stateKey(ownerId)}, ${JSON.stringify(patch)})
    on conflict (key) do update set value = (app_settings.value::jsonb || excluded.value::jsonb)::text`);
}

export async function backupStatus(ownerId: string, now = Date.now()): Promise<BackupStatus> {
  const state = await readState(ownerId);
  return {
    storage: hasStorage(),
    on: !!state,
    last: state?.last ?? null,
    error: state?.error ?? null,
    late: !!state && now - Date.parse(state.last.at) > LATE_MS,
  };
}

/**
 * Saves a locked copy of everything, checks it arrived whole, then clears out old ones. A
 * `recipient` (public key) turns backups on or changes their key, but only once a backup locked
 * with it is safely in: until then the old key stays. Earlier backups keep the key they were made for.
 */
export async function runBackup(ownerId: string, { recipient, now = new Date() }: { recipient?: string; now?: Date } = {}): Promise<void> {
  const state = await readState(ownerId);
  const lock = recipient ?? state?.recipient;
  if (!lock) throw new Error("Backups are off");
  try {
    const backup = await dumpOwner(db, ownerId);
    const all = backup.tables.people!;
    const people = all.filter((p) => !p.deleted_at && p.stage === "network").length;
    // Saving an emptied account every night would in time push out the backups that still have the people.
    if (!all.length && state?.last.people) throw new Error("There are no people left to back up");
    const file = Buffer.from(await seal(backup, lock));
    const path = `${folder(ownerId)}${now.toISOString().slice(0, 19).replaceAll(":", "-")}.json.gz.age`;
    const abortSignal = AbortSignal.timeout(STORE_MS);
    await put(path, file, { access: "private", contentType: "application/octet-stream", abortSignal });
    const { size } = await head(path, { abortSignal });
    if (size !== file.length) {
      await del(path, { abortSignal });
      throw new Error(`Stored ${size} of ${file.length} bytes`);
    }
    await patchState(ownerId, { recipient, last: { at: now.toISOString(), size, people, notes: backup.tables.notes!.length }, error: null });
    await prune(ownerId, abortSignal).catch((err) => console.error("old backups not cleared", err));
  } catch (err) {
    console.error("backup failed", err);
    const message = (err as Error).name === "TimeoutError" ? "The Blob store didn't answer in time" : reasonOf(err);
    if (!recipient) await patchState(ownerId, { error: message.slice(0, 300) });
    throw new Error(message);
  }
}

async function prune(ownerId: string, abortSignal: AbortSignal) {
  const { blobs } = await list({ prefix: folder(ownerId), abortSignal });
  const old = new Set(expiredBackups(blobs.map((b) => b.pathname.slice(folder(ownerId).length))));
  if (old.size) await del(blobs.filter((b) => old.has(b.pathname.slice(folder(ownerId).length))).map((b) => b.url), { abortSignal });
}

/** The nightly run: every owner with backups on. */
export async function runBackups(): Promise<{ ok: boolean; error?: string }[]> {
  const rows = await db.execute<{ id: string }>(sql`select id from profiles where exists (select 1 from app_settings where key = 'backup:' || profiles.id)`);
  const results = [];
  for (const { id } of rows) {
    results.push(
      await runBackup(id).then(
        () => ({ ok: true }),
        (err: Error) => ({ ok: false, error: err.message }),
      ),
    );
  }
  return results;
}
