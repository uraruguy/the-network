import { notFound, parseBody, withOwner } from "@/lib/api-server";
import { approachPerson } from "@/lib/data/to-meet";
import { approachInput } from "@/lib/schemas";

/** Records that the owner reached out (see approachPerson) → PersonDetail. Idempotent by `completionId`. */
export const POST = withOwner<{ id: string }>(async ({ ownerId, params, req }) => (await approachPerson(ownerId, params.id, await parseBody(req, approachInput))) ?? notFound());
