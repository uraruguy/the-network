import { z } from "zod";
import { HttpError, parseBody, withOwner } from "@/lib/api-server";
import { isRecipient } from "@/lib/backup/seal";
import { backupStatus, runBackup } from "@/lib/data/backups";

export const maxDuration = 60;

/** → {storage, on, last: {at, size, people, notes} | null, error, late} */
export const GET = withOwner(async ({ ownerId }) => backupStatus(ownerId));

const body = z.object({ recipient: z.string().max(4000).refine(isRecipient, "Not a backup key").optional() });

/** Backs up now; with `recipient` (a public key) also turns backups on or changes their key, if it works. → the new status */
export const POST = withOwner(
  async ({ ownerId, req }) => {
    const { recipient } = await parseBody(req, body);
    const { storage, on } = await backupStatus(ownerId);
    if (!storage) throw new HttpError(409, "Connect a private Blob store first.");
    if (!recipient && !on) throw new HttpError(409, "Turn backups on first.");
    await runBackup(ownerId, { recipient }).catch((err: Error) => {
      if (recipient) throw new HttpError(502, err.message, "unavailable");
      // Otherwise the status says what went wrong.
    });
    return backupStatus(ownerId);
  },
  { fresh: true },
);
