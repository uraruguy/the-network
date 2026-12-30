import "server-only";
import { and, asc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { pgError, qcol } from "./sql";

/** Lists: any set of people ("Ljubljana", "Investors"), optionally with the days the owner is there. */

const { lists, personLists, people } = schema;

const listCount = sql<number>`(select count(*)::int from ${personLists} pl join ${people} p on p.id = pl.person_id and p.deleted_at is null where pl.list_id = ${qcol(lists.id)})`;
const columns = { id: lists.id, name: lists.name, emoji: lists.emoji, startsOn: lists.startsOn, endsOn: lists.endsOn, sort: lists.sort };
/** `count`: live people on it, contacts and people to meet alike. */
export type ListRow = Pick<schema.List, keyof typeof columns> & { count: number };

export function listLists(ownerId: string): Promise<ListRow[]> {
  return db
    .select({ ...columns, count: listCount })
    .from(lists)
    .where(eq(lists.ownerId, ownerId))
    .orderBy(asc(lists.sort), asc(sql`lower(${lists.name})`));
}

async function getList(ownerId: string, id: string): Promise<ListRow | null> {
  const [row] = await db
    .select({ ...columns, count: listCount })
    .from(lists)
    .where(and(eq(lists.ownerId, ownerId), eq(lists.id, id)));
  return row ?? null;
}

export type ListWriteResult = { status: "ok"; list: ListRow; created?: boolean } | { status: "conflict" | "invalid"; message: string } | { status: "not_found" };
export type ListPatch = { name?: string; emoji?: string | null; startsOn?: string | null; endsOn?: string | null };

const BAD_DATES = { status: "invalid", message: "The last day needs a first day on or before it" } as const;

/** Creates a list, idempotently: a repeated client `id` or an existing name returns that list unchanged. */
export async function createList(ownerId: string, input: ListPatch & { id?: string; name: string }): Promise<ListWriteResult> {
  const { id, name, emoji = null, startsOn = null, endsOn = null } = input;
  if (id) {
    const [taken] = await db.select({ ownerId: lists.ownerId }).from(lists).where(eq(lists.id, id));
    if (taken) return taken.ownerId === ownerId ? { status: "ok", list: (await getList(ownerId, id))!, created: false } : { status: "conflict", message: "Id already in use" };
  }
  try {
    const [row] = await db
      .insert(lists)
      .values({ ...(id ? { id } : {}), ownerId, name, emoji, startsOn, endsOn, sort: sql`coalesce((select max(sort) + 1 from lists where owner_id = ${ownerId}), 0)` })
      .onConflictDoNothing()
      .returning({ id: lists.id });
    if (row) return { status: "ok", list: (await getList(ownerId, row.id))!, created: true };
  } catch (err) {
    if (pgError(err, "23514")) return BAD_DATES;
    throw err;
  }
  const [existing] = await db.select({ id: lists.id }).from(lists).where(and(eq(lists.ownerId, ownerId), sql`lower(${lists.name}) = lower(${name})`));
  return existing ? { status: "ok", list: (await getList(ownerId, existing.id))!, created: false } : { status: "conflict", message: "Couldn't create this list" };
}

export async function updateList(ownerId: string, id: string, patch: ListPatch): Promise<ListWriteResult> {
  const values = Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined)) as ListPatch;
  // Without a first day there is no last day either.
  if (values.startsOn === null) values.endsOn = null;
  try {
    if (Object.keys(values).length) await db.update(lists).set(values).where(and(eq(lists.ownerId, ownerId), eq(lists.id, id)));
  } catch (err) {
    if (pgError(err, "23505")) return { status: "conflict", message: "Another list already has this name" };
    if (pgError(err, "23514")) return BAD_DATES;
    throw err;
  }
  const list = await getList(ownerId, id);
  return list ? { status: "ok", list } : { status: "not_found" };
}

/** Deletes the list; the people on it stay. */
export async function deleteList(ownerId: string, id: string): Promise<boolean> {
  const rows = await db.delete(lists).where(and(eq(lists.ownerId, ownerId), eq(lists.id, id))).returning({ id: lists.id });
  return rows.length > 0;
}
