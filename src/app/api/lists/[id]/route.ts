import { HttpError, notFound, parseBody, withOwner } from "@/lib/api-server";
import { deleteList, updateList } from "@/lib/data/lists";
import { listPatch } from "@/lib/schemas";

/** Name / emoji / first and last day → ListRow. 409 if another list has the name. */
export const PATCH = withOwner<{ id: string }>(async ({ ownerId, params, req }) => {
  const result = await updateList(ownerId, params.id, await parseBody(req, listPatch));
  if (result.status === "ok") return result.list;
  if (result.status === "not_found") notFound();
  throw new HttpError(result.status === "invalid" ? 422 : 409, result.message);
});

/** Deletes the list; the people on it stay. Idempotent (offline replays). */
export const DELETE = withOwner<{ id: string }>(async ({ ownerId, params }) => {
  await deleteList(ownerId, params.id);
  return { ok: true };
});
