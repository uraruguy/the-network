"use client";
import type { QueryClient } from "@tanstack/react-query";
import { deleteStorage, inTime, makePersister, stopSaving } from "@/lib/offline/queryClient";
import { clearRecentPeople } from "@/lib/people/recent";

/** How long the server may take to end the session. Without an answer this device is cleared all the same. */
export const SERVER_WAIT_MS = 8000;

/**
 * Deliberate sign-out: ends the session and removes every private copy this browser holds.
 *
 *   const qc = useQueryClient();
 *   <Button onClick={() => signOutEverywhere(qc)}>Sign out</Button>
 *
 * Order matters: server-side state first (passkey cookie, Supabase refresh token), then local
 * copies (in-memory queries, the IndexedDB offline cache, runtime caches), then a full
 * navigation so nothing private survives in memory. Each step is best effort — a failing network
 * call must never leave private data on the device.
 *
 * Without an answer the session lives on at Supabase, but nobody holds its tokens any more: they
 * are deleted here, and the passkey cookie that may stay only counts with them. The sign-in page
 * says so; "Sign out other devices" ends it.
 *
 * This is NOT what happens when a session merely lapses (see src/lib/api.ts): then caches stay,
 * so offline edits survive until the owner signs back in.
 */
export async function signOutEverywhere(queryClient?: QueryClient): Promise<void> {
  // 1. Passkey cookie (httpOnly — only the server can clear it).
  const cookie = fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" }).catch(() => {});
  // 2. Supabase session: revokes this device's refresh token and clears the auth cookies. Loaded
  //    on demand so the Supabase client (and env validation) stays out of the settings bundle;
  //    settings warm it on idle (preloadSignOut). Should it still fail to load (a deploy since
  //    this page loaded removed the chunk), the auth cookies are deleted all the same.
  const session = loadSupabase()
    .then(({ supabaseBrowser }) => supabaseBrowser().auth.signOut({ scope: "local" }))
    .then(({ error }) => !error)
    .catch(() => false);
  const ended = (await inTime(Promise.all([session, cookie]).then(([done]) => done), SERVER_WAIT_MS)) === true;
  clearSupabaseCookies();
  // 3. Queries in memory (cancels in-flight fetches, drops paused offline mutations) and the
  //    ids of recently opened people.
  stopSaving();
  queryClient?.getMutationCache().clear();
  queryClient?.clear();
  clearRecentPeople();
  // 4. The persisted offline cache in IndexedDB. Removing the key empties it now; deleting the
  //    database also catches a throttled write the cache provider may still have in flight (it
  //    can land after the removal). The delete runs once this page's connection closes, and
  //    before the next page can open the database again.
  try {
    await makePersister().removeClient();
  } catch {}
  await deleteStorage();
  // 5. Runtime caches (pages, RSC payloads, map tiles…). The Serwist precache holds only the
  //    public app shell and stays, so the next sign-in still opens fast.
  await inTime(Promise.allSettled([clearRuntimeCaches(), clearExpiryList()]));
  // 6. Full navigation: drops in-memory state and history entries' bfcache.
  //    A late answer of a request still under way may bring fresh auth cookies: gone with the page, too.
  window.addEventListener("pagehide", clearSupabaseCookies);
  window.location.replace(ended ? "/login" : "/login?error=signout");
}

const loadSupabase = () => import("@/lib/supabase/client");

/** Loads the Supabase client chunk sign-out needs while it's surely on the server. */
export const preloadSignOut = () => void loadSupabase().catch(() => {});

/** Deletes the Supabase auth cookies (`sb-<ref>-auth-token`, its chunks, the PKCE verifier); they aren't httpOnly. */
export function clearSupabaseCookies() {
  for (const c of document.cookie.split(";")) {
    const name = c.split("=")[0]!.trim();
    if (name.startsWith("sb-")) document.cookie = `${name}=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax`;
  }
}

/** Deletes every Cache Storage entry except Serwist's precache (`serwist-precache-v2-…`). */
export async function clearRuntimeCaches(): Promise<void> {
  if (typeof caches === "undefined") return;
  const names = await caches.keys();
  await Promise.all(names.filter((n) => !n.includes("precache")).map((n) => caches.delete(n)));
}

/**
 * Empties the list of addresses the service worker keeps to know when a cached page is too old: they
 * name the people opened and, as /people?q=…, the words searched for. Deleting the database instead
 * would wait for the worker's connection, and creating it here would leave it without its index.
 */
export async function clearExpiryList(name = "serwist-expiration"): Promise<void> {
  if (!(await indexedDB.databases()).some((d) => d.name === name)) return;
  await new Promise<void>((resolve, reject) => {
    const open = indexedDB.open(name);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const stores = [...db.objectStoreNames];
      if (!stores.length) return resolve(db.close());
      const tx = db.transaction(stores, "readwrite");
      for (const store of stores) tx.objectStore(store).clear();
      tx.oncomplete = () => resolve(db.close());
      tx.onabort = () => reject(tx.error);
    };
  });
}
