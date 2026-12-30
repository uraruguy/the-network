import { sql } from "drizzle-orm";
import type { DbOrTx, Tx } from "@/lib/data/import-shared";
import { BACKUP_TABLES, type BackupTable, type Row } from "./tables";

/** What of the profile a restore brings back (its id and e-mail belong to the account). */
const PROFILE_FIELDS = ["display_name", "timezone", "home_location_id", "digest_hour", "digest_enabled"] as const;

export type Backup = {
  version: 1;
  createdAt: string;
  owner: { id: string; email: string };
  profile: Row;
  tables: Partial<Record<BackupTable, Row[]>>;
};

const rowsOf = async <T>(db: DbOrTx, query: ReturnType<typeof sql>) => (await db.execute(query)) as unknown as T[];

/** Everything the owner has, as the database holds it, from one moment (a single snapshot). */
export async function dumpOwner(db: DbOrTx, ownerId: string): Promise<Backup> {
  return db.transaction(
    async (tx) => {
      const [p] = await rowsOf<{ profile: Row }>(tx, sql`select to_jsonb(p) as profile from profiles p where id = ${ownerId}`);
      if (!p) throw new Error("No profile for this owner");
      const tables: Backup["tables"] = {};
      for (const t of BACKUP_TABLES) {
        const [r] = await rowsOf<{ rows: Row[] }>(tx, sql`select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) as rows from ${sql.identifier(t)} t where t.owner_id = ${ownerId}`);
        tables[t] = r!.rows;
      }
      return {
        version: 1,
        createdAt: new Date().toISOString(),
        owner: { id: ownerId, email: String(p.profile.email) },
        profile: Object.fromEntries(PROFILE_FIELDS.map((f) => [f, p.profile[f]])),
        tables,
      };
    },
    { isolationLevel: "repeatable read" },
  );
}

/**
 * Puts a backup in place of everything `ownerId` has in the backed-up tables. Rows keep their ids;
 * each table goes in as one statement, so people may introduce each other in any order. Only the
 * `updated_at` of people becomes now.
 */
export async function restoreOwner(tx: Tx, ownerId: string, backup: Backup): Promise<Record<string, number>> {
  for (const t of [...BACKUP_TABLES].reverse()) await tx.execute(sql`delete from ${sql.identifier(t)} where owner_id = ${ownerId}`);
  const restored: Record<string, number> = {};
  for (const t of BACKUP_TABLES) {
    const rows = backup.tables[t] ?? [];
    restored[t] = rows.length;
    if (!rows.length) continue;
    const columns = await rowsOf<{ name: string; ident: boolean }>(
      tx,
      sql`select column_name as name, identity_generation is not distinct from 'ALWAYS' as ident
          from information_schema.columns where table_schema = 'public' and table_name = ${t} and is_generated = 'NEVER'`,
    );
    // Only what both sides know: an older backup lacks newer columns, which then get their defaults.
    const shared = columns.filter((c) => c.name in rows[0]!);
    const names = sql.join(shared.map((c) => sql.identifier(c.name)), sql`, `);
    const json = JSON.stringify(rows.map((r) => ({ ...r, owner_id: ownerId })));
    await tx.execute(
      sql`insert into ${sql.identifier(t)} (${names}) ${shared.some((c) => c.ident) ? sql`overriding system value` : sql``}
          select ${names} from jsonb_populate_recordset(null::${sql.identifier(t)}, ${json}::jsonb)`,
    );
  }
  // The triggers on notes count deleted ones too, so these dates come from the backup itself.
  await tx.execute(sql`
    update people p set last_interaction_at = b.last_interaction_at, next_followup_at = b.next_followup_at
    from jsonb_populate_recordset(null::people, ${JSON.stringify(backup.tables.people ?? [])}::jsonb) b where p.id = b.id and p.owner_id = ${ownerId}`);
  // A rollback doesn't undo setval, so it may only ever go up.
  await tx.execute(sql`select setval('import_commit_log_id_seq', greatest((select max(id) from import_commit_log), last_value)) from import_commit_log_id_seq`);
  const fields = sql.join(PROFILE_FIELDS.map((f) => sql.identifier(f)), sql`, `);
  await tx.execute(
    sql`update profiles set (${fields}) = (select ${fields} from jsonb_populate_record(null::profiles, ${JSON.stringify(backup.profile)}::jsonb)) where id = ${ownerId}`,
  );
  return restored;
}
