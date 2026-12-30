import { NextResponse } from "next/server";
import { HttpError, parseBody, withOwner } from "@/lib/api-server";
import { createList, listLists } from "@/lib/data/lists";
import { listInput } from "@/lib/schemas";

/** → ListRow[] ({id, name, emoji, startsOn, endsOn, sort, count}) in display order. */
export const GET = withOwner(async ({ ownerId }) => listLists(ownerId));

/** Create (idempotent by name or client `id`) → ListRow (201 created / 200 existing). */
export const POST = withOwner(async ({ ownerId, req }) => {
  const result = await createList(ownerId, await parseBody(req, listInput));
  if (result.status !== "ok") throw new HttpError(result.status === "invalid" ? 422 : 409, "message" in result ? result.message : "Conflict");
  return NextResponse.json(result.list, { status: result.created ? 201 : 200 });
});
