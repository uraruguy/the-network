import { NextResponse } from "next/server";
import { runBackups } from "@/lib/data/backups";
import { fromScheduler } from "@/lib/security/cron";

export const maxDuration = 60;

/** Nightly backup (Vercel Cron). A failure answers 500, so the scheduler's log shows it too. */
export async function GET(req: Request) {
  if (!fromScheduler(req)) return NextResponse.json({ error: "unauthenticated", message: "Unauthorized" }, { status: 401 });
  const results = await runBackups();
  return NextResponse.json({ at: new Date().toISOString(), results }, { status: results.every((r) => r.ok) ? 200 : 500, headers: { "cache-control": "no-store" } });
}
