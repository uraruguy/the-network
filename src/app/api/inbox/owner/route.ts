import { withOwner } from "@/lib/api-server";
import { listInbox } from "@/lib/data/inbox";

export const GET = withOwner(async ({ ownerId }) => listInbox(ownerId));
