import { notFound, parseBody, withOwner } from "@/lib/api-server";
import { recordAudit } from "@/lib/data/audit";
import type { PersonDetail } from "@/lib/data/people";
import { meetPerson, stageOf, unmeetPerson } from "@/lib/data/to-meet";
import { meetInput } from "@/lib/schemas";

/** Runs a move between the two stages; the trail only gets the ones that moved someone. */
async function moved(ownerId: string, id: string, action: string, move: () => Promise<PersonDetail | null>) {
  const before = await stageOf(ownerId, id);
  const person = (await move()) ?? notFound();
  if (person.stage !== before) await recordAudit({ ownerId, actor: "user", action, entity: "person", entityId: id }).catch((err) => console.error(`[people] audit failed for ${action}`, err));
  return person;
}

/** "We met": moves someone from To meet into the network → PersonDetail. Idempotent. */
export const POST = withOwner<{ id: string }>(async ({ ownerId, params: { id }, req }) => {
  const { metAt } = await parseBody(req, meetInput);
  return moved(ownerId, id, "person.met", () => meetPerson(ownerId, id, metAt));
});

/** Back to To meet (undo) → PersonDetail. Idempotent. */
export const DELETE = withOwner<{ id: string }>(async ({ ownerId, params: { id } }) => moved(ownerId, id, "person.to_meet", () => unmeetPerson(ownerId, id)));
