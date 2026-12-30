import { gunzipSync, gzipSync } from "node:zlib";
import { Decrypter, Encrypter } from "age-encryption";
import type { Backup } from "./dump";

/**
 * A backup file: JSON → gzip → age (age-encryption.org), locked with the owner's public key. The
 * private key never reaches the server, so neither it nor the storage can open one. Without this
 * app: `age -d -i key.txt file.age | gunzip`.
 */
export async function seal(backup: Backup, recipient: string): Promise<Uint8Array> {
  const age = new Encrypter();
  age.addRecipient(recipient);
  return age.encrypt(gzipSync(JSON.stringify(backup)));
}

/** Whether `s` is a public key `seal` can lock with. */
export function isRecipient(s: string): boolean {
  try {
    new Encrypter().addRecipient(s);
    return s.startsWith("age1");
  } catch {
    return false;
  }
}

export async function open(file: Uint8Array, identity: string): Promise<Backup> {
  const age = new Decrypter();
  age.addIdentity(identity);
  return JSON.parse(gunzipSync(await age.decrypt(file)).toString("utf8"));
}
