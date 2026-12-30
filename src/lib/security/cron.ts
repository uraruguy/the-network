import "server-only";
import { serverEnv } from "@/lib/env";
import { bearerToken, safeEqual } from "./compare";

/**
 * Whether a scheduler (Vercel Cron, Supabase pg_cron) sent this: `Authorization: Bearer
 * <CRON_SECRET>`. Not accepted in query strings, which end up in logs and browser history.
 */
export function fromScheduler(req: Request): boolean {
  const secret = serverEnv().CRON_SECRET;
  return !!secret && safeEqual(bearerToken(req.headers.get("authorization")), secret);
}
