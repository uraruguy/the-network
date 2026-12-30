/**
 * Opens a backup and puts it in place of what the owner has now.
 *   pnpm backup:restore <file.json.gz.age> --key <key file> [--owner email] [--env .env.local] [--write] [--yes-prod]
 *
 * Without --write it runs in full and is rolled back, which is how to test a backup. The database
 * needs the migrations, the cities (`pnpm db:seed-cities`) and the owner's account first.
 */
import { readFileSync } from "node:fs";
import { reasonOf } from "@/lib/backup/reason";
import { bootstrap, die, resolveOwner, run } from "../import/_env";

run(async () => {
  const ctx = bootstrap({ writes: true });
  const file = ctx.args.positionals[0];
  const keyFile = ctx.args.opt("--key");
  if (!file || !keyFile) die("usage: pnpm backup:restore <file.json.gz.age> --key <key file> [--write]");
  const key = /AGE-SECRET-KEY-\S+/.exec(readFileSync(keyFile, "utf8"))?.[0] ?? die(`no backup key in ${keyFile}`);

  const [{ db }, { restoreOwner }, { open }, { inTransaction }] = await Promise.all([import("@/lib/db"), import("@/lib/backup/dump"), import("@/lib/backup/seal"), import("@/lib/data/import-shared")]);
  const backup = await open(readFileSync(file), key);
  const owner = await resolveOwner(ctx);
  const restored = await inTransaction(db, ctx.write, (tx) => restoreOwner(tx, owner.id, backup)).catch((e) => die(`FAILED: ${reasonOf(e)}`));
  console.log(JSON.stringify(restored, null, 2));
  console.log(`backup of ${backup.createdAt} → ${owner.email}${ctx.write ? "" : "\ndry run: rolled back (pass --write to restore)"}`);
});
