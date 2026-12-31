"use client";
import { hashKey, hydrate, onlineManager, QueryClient, type DehydratedState, type Mutation, type Query } from "@tanstack/react-query";
import type { PersistedClient, Persister, PersistQueryClientOptions } from "@tanstack/react-query-persist-client";
import { createStore, del, get, set, type UseStore } from "idb-keyval";
import { timedOut } from "@/lib/api";
import { retryWrite, signedOut } from "@/lib/queries/write-order";
import { isWriteForNote, type NoteDoc } from "@/lib/notes/cache";
import { contentVersion } from "@/lib/notes/version";
import { isBlankNote } from "@/lib/notes/write-rules";

// Bump when cached API shapes change incompatibly (v2: people index, note excerpts, activities).
// Bumping drops the whole persisted cache — including writes still queued offline — so additive
// fields (e.g. a note's `baseVersions`) don't bump it.
export const CACHE_VERSION = "v2";

/** How long a persisted cache stays usable offline. */
export const PERSIST_MAX_AGE = 1000 * 60 * 60 * 24 * 14;

/** Writes to IndexedDB are coalesced: at most one serialisation of the whole cache per window. */
export const PERSIST_THROTTLE_MS = 2000;
/** The cache is written in a pause this long after the last tap or key, or after PERSIST_MAX_WAIT_MS of constant use. */
export const PERSIST_PAUSE_MS = 800;
export const PERSIST_MAX_WAIT_MS = 6000;
/** How long IndexedDB may take to answer. Browsers can leave a request open for good (a frozen tab holding the lock, a stuck storage process). */
export const STORAGE_WAIT_MS = 1500;

export function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Data is single-user and rarely changes under us: keep it fresh-ish but serve cache instantly.
        staleTime: 30_000,
        gcTime: PERSIST_MAX_AGE, // keep 2 weeks offline
        // Once more after an error, but not after GET_TIMEOUT_MS without an answer: that long a wait is enough.
        retry: (failures, error) => failures < 1 && !timedOut(error),
        refetchOnWindowFocus: true,
        networkMode: "offlineFirst",
      },
      mutations: {
        networkMode: "offlineFirst",
        retry: retryWrite,
      },
    },
  });
}

/**
 * Key roots that never reach IndexedDB, whatever a query's meta says: chat transcripts, the
 * security overview, connected apps (token list), geocoder lookups and the import review (whole
 * imported notes, online-only work). Search results (`[root, "search", …]`) are volatile and
 * never persisted either.
 */
const NEVER_PERSIST = new Set(["chat", "security", "connected-apps", "cities", "import-review"]);

/** A note document holding words the server doesn't have yet (see NoteDoc): never dropped. */
const hasLocalContent = (query: Pick<Query, "queryKey" | "state">) => {
  const doc = query.queryKey[0] === "note" ? (query.state.data as NoteDoc | undefined) : undefined;
  return !!(doc?.syncPending || doc?.localOnly);
};

/**
 * Which queries reach IndexedDB: every successful query unless its key is excluded above or it
 * opts out with `meta: { persist: false }` (large, volatile or sensitive data). Entries not
 * refreshed for PERSIST_MAX_AGE are left out, so the persisted cache sheds what is no longer
 * opened (gc timers restart with every session and never get there) — but not while offline,
 * where nothing can be refreshed, and never a note with unsynced words.
 */
export function shouldPersistQuery(query: Pick<Query, "queryKey" | "meta" | "state">): boolean {
  const [root, sub] = query.queryKey;
  if (NEVER_PERSIST.has(String(root)) || sub === "search") return false;
  if (hasLocalContent(query)) return true;
  // Data, not status: a refetch that failed (a timeout on a weak signal) keeps the last good data.
  if (query.meta?.persist === false || query.state.data === undefined) return false;
  return Date.now() - query.state.dataUpdatedAt <= PERSIST_MAX_AGE || !onlineManager.isOnline();
}

/**
 * A query whose last refetch failed is stored as its last success: restored as an error, screens
 * that show an error state would hide the data it still has (and an Error serialises to `{}`).
 */
export function asLastSuccess(client: PersistedClient): PersistedClient {
  const queries = client.clientState.queries.map((q) =>
    q.state.status === "error" && q.state.data !== undefined ? { ...q, state: { ...q.state, status: "success" as const, error: null, fetchStatus: "idle" as const } } : q,
  );
  return { ...client, clientState: { ...client.clientState, queries } };
}

/**
 * Writes that can be sent again when their outcome is unknown (idempotent: client ids, PUTs,
 * PATCHes, deletes). Completing a follow-up is not — a repeat would skip a recurrence — and
 * neither is merging two people (online-only; a repeat 404s on the removed duplicate).
 */
export function isReplayableWrite(mutationKey: readonly unknown[] | undefined, variables: unknown): boolean {
  const [root, op] = mutationKey ?? [];
  switch (root) {
    case "people":
      return op !== "merge";
    case "notes":
    case "activities":
    case "lists":
    case "settings":
    case "chat":
      return true;
    case "reminders":
      return op !== "action" || (variables as { action?: unknown } | undefined)?.action !== "done";
    default:
      return false;
  }
}

/**
 * Paused (offline) writes are persisted so they survive a reload — and so are replayable writes
 * still in flight, which a closing tab would otherwise lose (see `resumeInFlight`), and any write
 * the server refused because the session had lapsed.
 */
export function shouldPersistMutation(m: Pick<Mutation, "state" | "options">): boolean {
  return m.state.isPaused || (m.state.status === "pending" && (signedOut(m.state.failureReason) || isReplayableWrite(m.options.mutationKey, m.state.variables)));
}

/** Restored writes that were in flight when the page went away resume like paused ones. */
export function resumeInFlight(client: PersistedClient): PersistedClient {
  const mutations = client.clientState.mutations.map((m) => (m.state.status === "pending" && !m.state.isPaused ? { ...m, state: { ...m.state, isPaused: true } } : m));
  return { ...client, clientState: { ...client.clientState, mutations } };
}

type DehydratedMutation = DehydratedState["mutations"][number];

/** Unsent words of a note that was opened or written again since the start: as a copy of their own, so neither text replaces the other. */
function apartFromLiveNotes(qc: QueryClient, { queries, mutations }: DehydratedState): DehydratedState {
  const writes = qc.getMutationCache().getAll();
  const isLive = (id: string) => writes.some((m) => isWriteForNote(m, id)) || !!qc.getQueryCache().find({ queryKey: ["note", id], exact: true })?.getObserversCount();
  const copied = new Set<string>();
  const kept = queries.flatMap((q) => {
    const doc = q.state.data as NoteDoc;
    if (!hasLocalContent(q) || !isLive(doc.id)) return [q];
    // Nothing of its own (a pin, a blank draft), or words the server got after all: the live note stays.
    if (!doc.baseVersions && !(doc.localOnly && !isBlankNote(doc))) return [];
    copied.add(doc.id);
    const live = qc.getQueryData<NoteDoc>(["note", doc.id]);
    if (live && contentVersion(live) === contentVersion(doc)) return [];
    const queryKey = ["note", crypto.randomUUID()];
    return [{ ...q, queryKey, queryHash: hashKey(queryKey), state: { ...q.state, data: { ...doc, id: queryKey[1], localOnly: true, syncPending: true, baseVersions: undefined } } }];
  });
  const carriesWords = (m: DehydratedMutation) => {
    const v = m.state.variables as { id?: string; body?: { contentText?: string; contentMd?: string } } | undefined;
    return m.mutationKey?.[0] === "notes" && !!v?.id && copied.has(v.id) && (m.mutationKey[1] === "create" || v.body?.contentText !== undefined || v.body?.contentMd !== undefined);
  };
  // Deleted before, written again since: the new words win.
  const undone = (m: DehydratedMutation) => hashKey(m.mutationKey ?? []) === hashKey(["notes", "delete"]) && writes.some((w) => isWriteForNote(w, (m.state.variables as { id: string }).id) && !!(w.state.variables as { content?: boolean }).content);
  return { queries: kept, mutations: mutations.filter((m) => !carriesWords(m) && !undone(m)) };
}

/** Fields changed since the start leave an older unsent patch to the same row, which would undo them. */
function withoutNewerFields(qc: QueryClient, mutations: DehydratedMutation[]): DehydratedMutation[] {
  type Vars = { id?: string; patch?: Record<string, unknown> } | undefined;
  const writes = qc.getMutationCache().getAll().filter((m) => m.state.status !== "error");
  return mutations.flatMap((m) => {
    const vars = m.state.variables as Vars;
    if (!vars?.patch) return [m];
    const newer = new Set(writes.filter((w) => hashKey(w.options.mutationKey ?? []) === hashKey(m.mutationKey ?? []) && (w.state.variables as Vars)?.id === vars.id).flatMap((w) => Object.keys((w.state.variables as Vars)?.patch ?? {})));
    if (!newer.size) return [m];
    const patch = Object.fromEntries(Object.entries(vars.patch).filter(([k]) => !newer.has(k)));
    return Object.keys(patch).length ? [{ ...m, state: { ...m.state, variables: { ...vars, patch } } }] : [];
  });
}

/**
 * Adds a stored cache that arrived after the app had started without it: newer data on screen
 * stays, unsent writes and notes with words the server doesn't have come back.
 */
export function mergeLateCache(qc: QueryClient, { timestamp, clientState: stored }: PersistedClient) {
  if (Date.now() - timestamp > PERSIST_MAX_AGE) return;
  const apart = apartFromLiveNotes(qc, stored);
  const clientState = { ...apart, mutations: withoutNewerFields(qc, apart.mutations) };
  hydrate(qc, clientState);
  for (const { queryKey, state } of clientState.queries) {
    const live = qc.getQueryCache().find({ queryKey, exact: true });
    if (live && hasLocalContent({ queryKey, state }) && !hasLocalContent(live)) qc.setQueryData(queryKey, state.data, { updatedAt: state.dataUpdatedAt });
  }
}

const LATE = Symbol("late");
/** `promise`, or LATE once it has taken STORAGE_WAIT_MS. */
export const inTime = <T>(promise: Promise<T>) => Promise.race([promise, new Promise<typeof LATE>((resolve) => setTimeout(resolve, STORAGE_WAIT_MS, LATE))]);

const DB = "keyval-store";
const baseStore = createStore(DB, "keyval");
/** Set once this window signs out: nothing is read back or written any more. */
let leaving = false;
/**
 * A window signing out deletes the database. While another window kept its connection, the deletion
 * and every later open would wait for it, in every window: let go, and reload into the sign-in page.
 */
const store: UseStore = (mode, run) =>
  baseStore(mode, (s) => {
    const { db } = s.transaction;
    db.onversionchange = () => {
      db.close();
      if (!leaving) window.location.reload();
    };
    return run(s);
  });

/** Sign-out: stops saving for good and deletes the database, without waiting for a storage that doesn't answer. */
export function stopSaving() {
  leaving = true;
}
export async function deleteStorage(): Promise<void> {
  await inTime(
    new Promise<void>((resolve) => {
      try {
        const req = indexedDB.deleteDatabase(DB);
        req.onsuccess = req.onerror = req.onblocked = () => resolve();
      } catch {
        resolve();
      }
    }),
  );
}

/** Runs `fn` when the main thread is idle — after the next paint where `requestIdleCallback` is missing (Safari). */
function whenIdle(fn: () => void, timeout: number) {
  if (typeof requestIdleCallback === "function") requestIdleCallback(() => fn(), { timeout });
  else if (typeof requestAnimationFrame === "function") requestAnimationFrame(() => setTimeout(fn, 16));
  else setTimeout(fn, 16);
}

/**
 * Resolves once the main thread goes idle after start-up — i.e. after React has hydrated every
 * Suspense boundary (each loading.tsx adds one, and they hydrate in later tasks than the root).
 * Restoring before that would let a late boundary hydrate with data the server HTML didn't have.
 */
function afterHydration(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  return new Promise((resolve) => whenIdle(resolve, 300));
}

let lastInput = -Infinity;
if (typeof window !== "undefined") {
  for (const type of ["pointerdown", "keydown"]) window.addEventListener(type, () => (lastInput = Date.now()), { capture: true, passive: true });
}

let flushActive: (() => Promise<void>) | null = null;

/**
 * Writes the newest cache snapshot to IndexedDB right away, skipping the throttle — call on
 * pagehide / tab hidden so a just-queued save (and its `syncPending` flag) is on disk before the
 * page may be killed. No-op until the persisted cache has been restored, and when nothing changed
 * since the last write.
 */
export function flushPersistedCache(): Promise<void> {
  return flushActive?.() ?? Promise.resolve();
}

/**
 * Saves the cache to IndexedDB. Every cache change hands over a snapshot synchronously; the newest
 * is serialised at most once per PERSIST_THROTTLE_MS, in a pause between taps and keys and once the
 * main thread is idle: stringifying the whole cache takes tens of milliseconds on a phone, enough
 * to stutter typing or a page transition. `flush` writes the newest snapshot at once.
 *
 * The app waits for the restore, so it is cut short after STORAGE_WAIT_MS. A cache that arrives
 * later goes to `onLate`; until then nothing is written, which would replace it unread.
 */
export function makePersister(onLate?: (client: PersistedClient) => void): Persister & { flush: () => Promise<void> } {
  const key = `the-network-cache-${CACHE_VERSION}`;
  let latest: PersistedClient | null = null;
  let dirty = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let lastWrite = -Infinity;
  let waitingSince = 0;
  let unread = false;
  // One failed read (Safari drops connections of a suspended app) must not cost the stored cache, which is removed when it can't be read.
  const read = () => get<string>(key, store).catch(() => new Promise((ok) => setTimeout(ok, 200)).then(() => get<string>(key, store)));
  const flush = async () => {
    if (leaving || unread || !dirty || !latest) return;
    dirty = false;
    lastWrite = Date.now();
    try {
      await set(key, JSON.stringify(asLastSuccess(latest)), store);
    } catch {
      dirty = true; // e.g. storage full: the next save or flush tries again
    }
  };
  const writeInPause = () => {
    // Unsent changes exist nowhere else: they don't wait for a pause.
    const pause = latest?.clientState.mutations.length ? 0 : Math.min(lastInput + PERSIST_PAUSE_MS, waitingSince + PERSIST_MAX_WAIT_MS);
    const wait = Math.max(lastWrite + PERSIST_THROTTLE_MS, pause) - Date.now();
    if (wait > 0) timer = setTimeout(writeInPause, wait);
    else whenIdle(() => void flush(), 1000);
  };
  flushActive = flush;
  return {
    persistClient: (client) => {
      latest = client;
      if (!dirty) waitingSince = Date.now();
      dirty = true;
      clearTimeout(timer);
      timer = setTimeout(writeInPause, 0);
    },
    restoreClient: async () => {
      const hydrated = afterHydration();
      const stored = read().then((json) => (json ? resumeInFlight(JSON.parse(json) as PersistedClient) : undefined));
      // With nothing stored there's nothing to hold back: the network may start at once.
      await Promise.race([hydrated, stored.then((client) => client && hydrated)]);
      const client = await inTime(stored);
      if (client !== LATE) return client;
      unread = true;
      void stored
        .then((late) => late && !leaving && onLate?.(late))
        .catch(() => {})
        .finally(() => {
          unread = false;
          if (dirty) writeInPause();
        });
      return undefined;
    },
    removeClient: async () => void (await inTime(del(key, store))),
    flush,
  };
}

/** Everything `PersistQueryClientProvider` needs besides the client. */
export function makePersistOptions(onLate?: (client: PersistedClient) => void): Omit<PersistQueryClientOptions, "queryClient"> {
  return {
    persister: makePersister(onLate),
    buster: CACHE_VERSION,
    maxAge: PERSIST_MAX_AGE,
    dehydrateOptions: { shouldDehydrateQuery: shouldPersistQuery, shouldDehydrateMutation: shouldPersistMutation },
  };
}
