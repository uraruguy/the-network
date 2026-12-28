import { notFound, parseBody, withOwner } from "@/lib/api-server";
import { recordAudit } from "@/lib/data/audit";
import { meetPerson, unmeetPerson } from "@/lib/data/to-meet";
import { meetInput } from "@/lib/schemas";

const audit = (ownerId: string, action: string, entityId: string) =>
  recordAudit({ ownerId, actor: "user", action, entity: "person", entityId }).catch((err) => console.error(`[people] audit failed for ${action}`, err));

/** "We met": moves someone from To meet into the network → PersonDetail. Idempotent. */
export const POST = withOwner<{ id: string }>(async ({ ownerId, params, req }) => {
  const { metAt } = await parseBody(req, meetInput);
  const person = (await meetPerson(ownerId, params.id, metAt)) ?? notFound();
  await audit(ownerId, "person.met", params.id);
  return person;
});

/** Back to To meet (undo) → PersonDetail. Idempotent. */
export const DELETE = withOwner<{ id: string }>(async ({ ownerId, params }) => {
  const person = (await unmeetPerson(ownerId, params.id)) ?? notFound();
  await audit(ownerId, "person.to_meet", params.id);
  return person;
});
