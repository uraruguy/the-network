import "server-only";
import { sql } from "drizzle-orm";
import type { Tx } from "@/lib/db";

/**
 * "Last in touch" after the interaction at `at` is undone: if nothing later had moved it, it goes
 * back to the latest note, history entry or meeting that is left. `at` is text to keep its microseconds.
 */
export function forgetContact(tx: Tx, ownerId: string, personId: string, at: string) {
  return tx.execute(sql`
    update people p set last_interaction_at = greatest(
      (select max(n.occurred_at) from notes n where n.person_id = p.id and n.deleted_at is null),
      (select max(c.completed_at) from reminder_completions c where c.person_id = p.id),
      case when p.joined_at is not null then least((p.met_at + interval '12 hours') at time zone 'UTC', p.joined_at) end
    )
    where p.owner_id = ${ownerId} and p.id = ${personId} and p.last_interaction_at <= ${at}::timestamptz`);
}
