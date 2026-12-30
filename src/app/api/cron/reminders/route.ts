import { NextResponse } from "next/server";
import { runDigest } from "@/lib/data/digest";
import { fromScheduler } from "@/lib/security/cron";

export const maxDuration = 60;

/**
 * Daily digest trigger. Callers: Vercel Cron and Supabase pg_cron (`private.ping_digest`). The
 * preview lives at /api/settings/digest/preview for the owner.
 */
async function handle(req: Request) {
  if (!fromScheduler(req)) return NextResponse.json({ error: "unauthenticated", message: "Unauthorized" }, { status: 401 });
  const force = new URL(req.url).searchParams.get("force") === "1";
  const results = await runDigest({ force });
  // Per-recipient outcome without addresses: this response may be logged by the scheduler.
  return NextResponse.json(
    { ok: true, at: new Date().toISOString(), results: results.map(({ sent, reason, count }) => ({ sent, reason, count })) },
    { headers: { "cache-control": "no-store" } },
  );
}

export const GET = handle;
export const POST = handle;
