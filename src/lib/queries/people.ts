"use client";
import { onlineManager, queryOptions, useInfiniteQuery, useIsMutating, useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import { toast } from "@/components/ui/Toast";
import { api, ApiError } from "@/lib/api";
import type { DeletedPerson } from "@/lib/data/people";
import type { MergeReport } from "@/lib/data/people-merge";
import { bulkBatches } from "@/lib/people/bulk";
import type { NoteDoc } from "@/lib/notes/cache";
import type { PersonInput, PersonPatch } from "@/lib/schemas";
import { fold } from "@/lib/text";
import { matchesText, toLegacyDetail, toPersonListItem } from "./compat";
import { chatKeys } from "./chat";
import { keys } from "./keys";
import { applyPersonPatch, indexRowFromDetail, peopleRefresh, seedPersonDetail, upsertIndexRow, type Lookups, type PeopleRefresh } from "./people-cache";
import { LIST_MUT, registerListMutations } from "./lists";
import { applyHistoryChange, registerReminderMutations, type HistoryEntry, type NotePreview } from "./reminders";
import { registerTaxonomyMutations, useActivities } from "./taxonomy";
import type { ActivityRow, Category, NotesPage, PeopleSearchPage, PersonDetailApi, PersonIndexRow, RecentNoteApi, TagRow } from "./types";
import { activityEntity, hasQueuedWrite, listEntity, noteEntity, ParentPendingError, personEntity, scopeFor } from "./write-order";

export type { MergeReport };

export type PeopleFilters = { q?: string; category?: string; warmth?: string; country?: string };

/* ---------- reads ---------- */

const inNetwork = (rows: PersonIndexRow[]) => rows.filter((p) => p.stage !== "to_meet");

/** The network: everyone you know, without the people you have yet to meet. See `useEveryone`. */
export function usePeopleIndex() {
  return useQuery({ ...everyone, select: inNetwork });
}

/**
 * Every person as a compact row, people to meet included (cached whole, persisted offline).
 * About 1 MB for 1.5k people, so it isn't refetched on every visit: writes on this device patch or invalidate it, and coming back
 * to the app refreshes it once it's a minute old. Not tied to the query `signal`: screens that
 * read it unmount and mount within one navigation, which would abort and restart the download.
 */
const everyone = queryOptions({
  queryKey: keys.peopleIndex(),
  queryFn: () => api.get<PersonIndexRow[]>("/api/people"),
  staleTime: 5 * 60_000,
  refetchOnWindowFocus: (q) => (Date.now() - q.state.dataUpdatedAt > 60_000 ? "always" : false),
});
export const useEveryone = () => useQuery(everyone);

export function useCategories() {
  return useQuery({ queryKey: keys.categories(), queryFn: () => api.get<Category[]>("/api/categories"), staleTime: 5 * 60_000 });
}

/**
 * v1-compatible people list, filtered locally from the cached index (instant, works offline).
 * Rows carry `categories` objects and legacy `hobbies` for the current screens.
 */
export function usePeople(filters: PeopleFilters = {}) {
  const index = usePeopleIndex();
  const { data: cats } = useCategories();
  const { data: acts } = useActivities();
  const { q, category, warmth, country } = filters;
  const data = useMemo(() => {
    if (!index.data) return undefined;
    const needle = q ? fold(q.trim()) : "";
    return index.data
      .filter(
        (p) =>
          matchesText(p, needle, fold) &&
          (!category || p.categoryIds.includes(category)) &&
          (!warmth || p.warmth === warmth) &&
          (!country || p.homeLocation?.countryCode?.toUpperCase() === country.toUpperCase()),
      )
      .map((p) => toPersonListItem(p, cats ?? [], acts ?? []));
  }, [index.data, cats, acts, q, category, warmth, country]);
  return { ...index, data };
}

/** Server-side people search (ranked full-text + filters), paginated. For AI-ish / large queries. */
export function usePeopleSearch(params: Record<string, string | string[] | undefined>, opts: { enabled?: boolean } = {}) {
  return useInfiniteQuery({
    queryKey: keys.peopleSearch(params),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => {
      const qs = new URLSearchParams();
      for (const [k, v] of Object.entries(params)) {
        if (Array.isArray(v)) v.forEach((x) => qs.append(k, x));
        else if (v) qs.set(k, v);
      }
      if (pageParam) qs.set("cursor", pageParam);
      return api.get<PeopleSearchPage>(`/api/people/search?${qs}`);
    },
    getNextPageParam: (last) => last.nextCursor,
    enabled: opts.enabled ?? true,
    gcTime: 60_000,
    meta: { persist: false },
  });
}

/**
 * A person's detail, for every reader of `["person", id]` and the intent prefetch. While a write
 * to the person is queued (offline, or replaying after a reload) the cached detail already shows
 * it and the server's would roll it back on screen, so the cache answers instead.
 */
export const personDetailQuery = (id: string) =>
  queryOptions({
    queryKey: keys.person(id),
    queryFn: ({ client, signal }) => {
      const cached = client.getQueryData<PersonDetailApi>(keys.person(id));
      const entity = personEntity(id);
      if (cached && entity && hasQueuedWrite(client, entity)) return cached;
      return api.get<PersonDetailApi>(`/api/people/${id}`, { signal });
    },
    retry: (count, e) => !(e instanceof ApiError && e.status === 404) && count < 1,
  });

/** Warms a person's detail on intent (hover, focus, touch); not while a write to them is queued. */
export function prefetchPerson(qc: QueryClient, id: string) {
  const entity = personEntity(id);
  if (entity && !hasQueuedWrite(qc, entity)) void qc.prefetchQuery(personDetailQuery(id));
}

/** Raw v2 person detail. */
export function usePersonDetail(id: string | null) {
  return useQuery({ ...personDetailQuery(id ?? ""), enabled: !!id });
}

/**
 * The profile screen's read: the full detail, plus the cached index row as an instant preview
 * (name, role, city, avatar) while the detail loads. A person created on this device whose create
 * is still queued (offline) isn't fetched — the seeded detail is the truth until it syncs.
 */
export function usePersonProfile(id: string) {
  const creating = useIsMutating({ mutationKey: MUT.createPerson, predicate: (m) => (m.state.variables as { id?: string } | undefined)?.id === id });
  const detail = useQuery({ ...personDetailQuery(id), enabled: !!id && creating === 0 });
  const { data: index } = useEveryone();
  const preview = useMemo(() => index?.find((p) => p.id === id), [index, id]);
  const notFound = !detail.data && detail.error instanceof ApiError && detail.error.status === 404;
  return { ...detail, person: detail.data, preview, notFound, creating: creating > 0 };
}

/** v1-compatible person detail (adds `hobbies`, note `contentText`). */
export function usePerson(id: string | null) {
  const q = usePersonDetail(id);
  const { data: acts } = useActivities();
  const data = useMemo(() => (q.data ? toLegacyDetail(q.data, acts ?? []) : undefined), [q.data, acts]);
  return { ...q, data };
}

/** A person's notes, newest first, page by page (excerpts unless `full`). */
export function usePersonNotes(personId: string | null, opts: { full?: boolean; pageSize?: number } = {}) {
  return useInfiniteQuery({
    queryKey: [...keys.personNotes(personId ?? ""), opts.full ? "full" : "summary"],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => {
      const qs = new URLSearchParams({ limit: String(opts.pageSize ?? 30) });
      if (opts.full) qs.set("full", "1");
      if (pageParam) qs.set("before", pageParam);
      return api.get<NotesPage>(`/api/people/${personId}/notes?${qs}`);
    },
    getNextPageParam: (last) => last.nextCursor,
    enabled: !!personId,
  });
}

/** Recently deleted: everyone removed, newest first. Live only (small, and changes with every removal). */
export function useDeletedPeople(enabled = true) {
  return useQuery({
    queryKey: keys.deletedPeople(),
    queryFn: () => api.get<DeletedPerson[]>("/api/people/deleted"),
    enabled,
    meta: { persist: false },
  });
}

/**
 * What merging `id` into `into` would move (a server-side dry run, nothing saved). Live only:
 * never persisted, refetched each time the pair is shown.
 */
export function useMergePreview(id: string, into: string | null) {
  return useQuery({
    queryKey: keys.mergePreview(id, into ?? ""),
    queryFn: () => api.get<MergeReport>(`/api/people/${id}/merge?into=${into}`),
    enabled: !!into && into !== id,
    staleTime: 0,
    gcTime: 60_000,
    retry: false,
    meta: { persist: false },
  });
}

/* ---------- optimistic cache plumbing ---------- */

/** Everything cached that optimistic person writes resolve relations from. */
export function cachedLookups(qc: QueryClient): Lookups {
  return {
    categories: qc.getQueryData<Category[]>(keys.categories()),
    activities: qc.getQueryData<ActivityRow[]>(keys.activities()),
    tags: qc.getQueryData<TagRow[]>(keys.tags()),
    people: qc.getQueryData<PersonIndexRow[]>(keys.peopleIndex()),
  };
}

/** Writes a detail into the cache and mirrors it into the people index. */
function putPerson(qc: QueryClient, detail: PersonDetailApi) {
  qc.setQueryData(keys.person(detail.id), detail);
  qc.setQueryData<PersonIndexRow[]>(keys.peopleIndex(), (rows) => (rows ? upsertIndexRow(rows, indexRowFromDetail(detail)) : rows));
}

function removeFromIndex(qc: QueryClient, id: string) {
  qc.setQueryData<PersonIndexRow[]>(keys.peopleIndex(), (rows) => rows?.filter((r) => r.id !== id));
}

/** Restored people leave Recently deleted at once. */
function dropFromDeleted(qc: QueryClient, ids: readonly string[]) {
  const back = new Set(ids);
  qc.setQueryData<DeletedPerson[]>(keys.deletedPeople(), (list) => list?.filter((p) => !back.has(p.id)));
}

/** Merges `fields` into a person's cached detail and index row, whichever are there. */
export function patchCached(qc: QueryClient, id: string, fields: Record<string, unknown>) {
  qc.setQueryData<PersonDetailApi>(keys.person(id), (p) => (p ? { ...p, ...fields } : p));
  qc.setQueryData<PersonIndexRow[]>(keys.peopleIndex(), (rows) => rows?.map((r) => (r.id === id ? { ...r, ...fields } : r)));
}

/** A removed person's follow-ups and notes leave Today (and every other list) at once. */
function removePersonRows(qc: QueryClient, id: string) {
  removeReminderRows(qc, id);
  qc.setQueryData<RecentNoteApi[]>(keys.recentNotes(), (list) => list?.filter((n) => n.personId !== id));
}

function removeReminderRows(qc: QueryClient, id: string) {
  for (const [key, list] of qc.getQueriesData<{ personId: string }[]>({ queryKey: ["reminders"] })) {
    if (list?.some((r) => r.personId === id)) qc.setQueryData(key, list.filter((r) => r.personId !== id));
  }
}

/** Lists that hold a person's follow-ups and notes (Today): refreshed after a removal or restore. */
function invalidatePersonRows(qc: QueryClient) {
  qc.invalidateQueries({ queryKey: ["reminders"] });
  qc.invalidateQueries({ queryKey: ["notes"] });
  qc.invalidateQueries({ queryKey: keys.stats() });
}

/** Refreshes owed by person writes that settled while others were still in flight. */
const owedRefresh = new WeakMap<QueryClient, PeopleRefresh>();

/**
 * Server truth for everything a person write touches — deferred while other person writes are in
 * flight (the last to settle refreshes for all). `saved`: the fields of a create/update that
 * succeeded, whose answer is already in the index (see peopleRefresh) — the index is refetched
 * only if a read of it was still in flight, which may predate the write.
 */
function invalidatePeople(qc: QueryClient, id?: string, saved?: Partial<PersonPatch>) {
  const need = peopleRefresh(saved, owedRefresh.get(qc));
  if (qc.isFetching({ queryKey: keys.peopleIndex() })) need.index = true;
  if (qc.isMutating({ mutationKey: ["people"] }) > 1) {
    owedRefresh.set(qc, need);
    return;
  }
  owedRefresh.delete(qc);
  if (need.index) qc.invalidateQueries({ queryKey: ["people"] });
  else qc.invalidateQueries({ queryKey: ["people"], predicate: (q) => q.queryKey[1] !== "index" });
  if (id) qc.invalidateQueries({ queryKey: keys.person(id) });
  qc.invalidateQueries({ queryKey: keys.globe() });
  qc.invalidateQueries({ queryKey: keys.graph() });
  qc.invalidateQueries({ queryKey: keys.stats() });
  if (need.taxonomy) qc.invalidateQueries({ queryKey: keys.taxonomy() });
  if (need.tags) qc.invalidateQueries({ queryKey: keys.tags() });
  if (need.activities) qc.invalidateQueries({ queryKey: keys.activities() });
  if (need.lists) qc.invalidateQueries({ queryKey: keys.lists() });
}

/**
 * Refetches someone after a rejected write, once it has settled: until then it still counts as a
 * queued write, and the detail's queryFn would answer with the optimistic state (personDetailQuery).
 */
function dropOptimistic(qc: QueryClient, id: string) {
  setTimeout(() => {
    qc.invalidateQueries({ queryKey: keys.person(id) });
    qc.invalidateQueries({ queryKey: keys.peopleIndex() });
  });
}

const errorText = (e: unknown) => (e instanceof Error ? e.message : undefined);

/**
 * Removes cached queries now — or, while a screen still shows them, once it lets go: the page of
 * a card being merged away keeps its data until it navigates, instead of refetching a 404.
 */
function removeWhenUnobserved(qc: QueryClient, queryKey: readonly unknown[], exact = false) {
  const cache = qc.getQueryCache();
  for (const query of cache.findAll({ queryKey, exact })) {
    if (!query.getObserversCount()) {
      cache.remove(query);
      continue;
    }
    const unsubscribe = cache.subscribe((e) => {
      if (e.query !== query || e.type !== "observerRemoved" || query.getObserversCount()) return;
      unsubscribe();
      cache.remove(query);
    });
  }
}

/**
 * After a merge, everything cached about the duplicate belongs to the kept person: its profile
 * and note list leave the cache, and open note documents (possibly with unsynced edits) are
 * re-pointed so a later save can't move a note back onto the removed card.
 */
function forgetMergedPerson(qc: QueryClient, dropId: string, keepId: string) {
  removeFromIndex(qc, dropId);
  removeWhenUnobserved(qc, keys.person(dropId), true);
  removeWhenUnobserved(qc, keys.personNotes(dropId));
  for (const [key, doc] of qc.getQueriesData<NoteDoc>({ queryKey: ["note"] })) {
    if (doc?.personId === dropId) qc.setQueryData(key, { ...doc, personId: keepId });
  }
}

/* ---------- mutations (defaults registered once so paused/offline mutations can resume after reload) ---------- */

export const MUT = {
  createPerson: ["people", "create"] as const,
  updatePerson: ["people", "update"] as const,
  deletePerson: ["people", "delete"] as const,
  restorePerson: ["people", "restore"] as const,
  mergePeople: ["people", "merge"] as const,
  deletePeople: ["people", "deleteMany"] as const,
  restorePeople: ["people", "restoreMany"] as const,
  approachPerson: ["people", "approach"] as const,
  meetPerson: ["people", "meet"] as const,
  unmeetPerson: ["people", "unmeet"] as const,
};

/** One bulk request (≤ BULK_MAX ids) → the ids that changed. */
export type BulkPeopleResult = { action: "delete" | "restore"; ids: string[] };

export type CreatePersonVars = PersonInput & { id: string };
export type UpdatePersonVars = { id: string; patch: PersonPatch };
/** Merge person `id` (the duplicate, removed) into `into` (kept). */
export type MergePeopleVars = { id: string; into: string };
/** Reached out to someone without a follow-up; `notePreview` shows until the server's copy arrives, never sent. */
export type ApproachVars = { id: string; completionId: string; noteId?: string | null; notePreview?: NotePreview; message: string | null };
export type MeetVars = { id: string; metAt: string };
export type MergePeopleResult = { person: PersonDetailApi; report: MergeReport };

/** A merge never queues: it rewrites two people at once, so it runs now or fails loudly. */
export class OfflineMergeError extends Error {
  constructor() {
    super("You’re offline. Merging needs a connection.");
    this.name = "OfflineMergeError";
  }
}

/**
 * Registers mutation defaults for people — and, until the providers call each registrar, also
 * for activities/tags, lists and reminders (safe to call more than once). Optimistic cache changes
 * run in `onMutate`, so they happen once (a persisted mutation resuming after a reload skips it).
 */
export function registerPeopleMutations(qc: QueryClient) {
  qc.setMutationDefaults<PersonDetailApi, Error, CreatePersonVars>(MUT.createPerson, {
    mutationFn: (input: CreatePersonVars) => afterLists(qc, input.listIds, () => api.post<PersonDetailApi>("/api/people", input)),
    onMutate: async (input: CreatePersonVars) => {
      if (!qc.getQueryData(keys.person(input.id))) putPerson(qc, seedPersonDetail(input, cachedLookups(qc)));
    },
    onSuccess: (data: PersonDetailApi) => putPerson(qc, data),
    onError: (e: unknown, input: CreatePersonVars) => {
      removeFromIndex(qc, input.id);
      qc.removeQueries({ queryKey: keys.person(input.id), exact: true });
      toast.error(`Couldn’t add ${input.displayName}`, {
        description: errorText(e),
        duration: 10_000,
        action: { label: "Retry", onClick: () => void runPerson(qc, MUT.createPerson, input, input.id).catch(() => {}) },
      });
    },
    onSettled: (_d: unknown, e: unknown, input: CreatePersonVars) => invalidatePeople(qc, input.id, e ? undefined : input),
  });
  qc.setMutationDefaults<PersonDetailApi, Error, UpdatePersonVars>(MUT.updatePerson, {
    mutationFn: ({ id, patch }: UpdatePersonVars) => afterLists(qc, patch.listIds, () => api.patch<PersonDetailApi>(`/api/people/${id}`, patch)),
    onMutate: async ({ id, patch }: UpdatePersonVars) => {
      await qc.cancelQueries({ queryKey: keys.person(id) });
      const current = qc.getQueryData<PersonDetailApi>(keys.person(id));
      if (current) putPerson(qc, applyPersonPatch(current, patch, cachedLookups(qc)));
      else if (patch.listIds) patchCached(qc, id, { listIds: patch.listIds });
    },
    onSuccess: (data: PersonDetailApi) => putPerson(qc, data),
    onError: (e: unknown, { id }: UpdatePersonVars) => {
      toast.error("Couldn’t save changes", { description: errorText(e) });
      dropOptimistic(qc, id);
    },
    onSettled: (_d: unknown, e: unknown, { id, patch }: UpdatePersonVars) => invalidatePeople(qc, id, e ? undefined : patch),
  });
  qc.setMutationDefaults<unknown, Error, string>(MUT.deletePerson, {
    mutationFn: (id: string) => api.delete(`/api/people/${id}`),
    onMutate: async (id: string) => {
      removeFromIndex(qc, id);
      removePersonRows(qc, id);
    },
    onError: (e: unknown) => {
      toast.error("Couldn’t remove this person", { description: errorText(e) });
      qc.invalidateQueries({ queryKey: keys.peopleIndex() });
    },
    onSettled: (_d: unknown, _e: unknown, id: string) => {
      invalidatePersonRows(qc);
      invalidatePeople(qc, id);
    },
  });
  qc.setMutationDefaults<PersonDetailApi, Error, string>(MUT.restorePerson, {
    mutationFn: (id: string) => api.post<PersonDetailApi>(`/api/people/${id}/restore`),
    onMutate: async (id: string) => {
      const cached = qc.getQueryData<PersonDetailApi>(keys.person(id));
      if (cached) putPerson(qc, cached);
      dropFromDeleted(qc, [id]);
    },
    onSuccess: (data: PersonDetailApi) => putPerson(qc, data),
    onError: (e: unknown) => toast.error("Couldn’t restore", { description: errorText(e) }),
    onSettled: (_d: unknown, _e: unknown, id: string) => {
      invalidatePersonRows(qc);
      invalidatePeople(qc, id);
    },
  });
  // Bulk remove / restore (People → Select, Recently deleted). Idempotent, so they queue offline
  // and replay like single removals; one request per BULK_MAX ids.
  qc.setMutationDefaults<BulkPeopleResult, Error, string[]>(MUT.deletePeople, {
    mutationFn: (ids: string[]) => api.post<BulkPeopleResult>("/api/people/bulk", { action: "delete", ids }),
    onMutate: async (ids: string[]) => {
      const gone = new Set(ids);
      qc.setQueryData<PersonIndexRow[]>(keys.peopleIndex(), (rows) => rows?.filter((r) => !gone.has(r.id)));
      for (const id of ids) removePersonRows(qc, id);
    },
    onError: (e: unknown) => {
      toast.error("Couldn’t remove these people", { description: errorText(e) });
      qc.invalidateQueries({ queryKey: keys.peopleIndex() });
    },
    onSettled: (_d: unknown, _e: unknown, ids: string[]) => {
      invalidatePersonRows(qc);
      invalidatePeople(qc);
      for (const id of ids) qc.invalidateQueries({ queryKey: keys.person(id) });
    },
  });
  qc.setMutationDefaults<BulkPeopleResult, Error, string[]>(MUT.restorePeople, {
    mutationFn: (ids: string[]) => api.post<BulkPeopleResult>("/api/people/bulk", { action: "restore", ids }),
    onMutate: async (ids: string[]) => {
      // Profiles still cached (an undo right after a removal) come back into the list at once.
      for (const id of ids) {
        const cached = qc.getQueryData<PersonDetailApi>(keys.person(id));
        if (cached) putPerson(qc, cached);
      }
      dropFromDeleted(qc, ids);
    },
    onError: (e: unknown) => toast.error("Couldn’t restore", { description: errorText(e) }),
    onSettled: (_d: unknown, _e: unknown, ids: string[]) => {
      invalidatePersonRows(qc);
      invalidatePeople(qc);
      for (const id of ids) qc.invalidateQueries({ queryKey: keys.person(id) });
    },
  });
  qc.setMutationDefaults<MergePeopleResult, Error, MergePeopleVars>(MUT.mergePeople, {
    mutationFn: ({ id, into }: MergePeopleVars) => {
      if (!onlineManager.isOnline()) throw new OfflineMergeError();
      return api.post<MergePeopleResult>(`/api/people/${id}/merge`, { into });
    },
    // Online-only and never retried or replayed (see isReplayableWrite): a repeat after a lost
    // response would 404 on the removed duplicate.
    networkMode: "always",
    retry: false,
    onSuccess: ({ person }: MergePeopleResult, { id }: MergePeopleVars) => {
      forgetMergedPerson(qc, id, person.id);
      putPerson(qc, person);
    },
    onError: (e: unknown) => toast.error("Couldn’t merge", { description: errorText(e) }),
    onSettled: (_d: unknown, _e: unknown, { id, into }: MergePeopleVars) => {
      qc.invalidateQueries({ queryKey: ["reminders"] });
      // Every note list (Today, the kept person's) — except the duplicate's own, which is going away.
      qc.invalidateQueries({ queryKey: ["notes"], predicate: (q) => !(q.queryKey[1] === "person" && q.queryKey[2] === id) });
      qc.invalidateQueries({ queryKey: chatKeys.threads() });
      qc.invalidateQueries({ queryKey: keys.stats() });
      invalidatePeople(qc, into);
    },
  });
  /** What the three below share: the server's answer replaces the optimistic one, failures toast and resync. */
  const journey = {
    onSuccess: (data: PersonDetailApi) => putPerson(qc, data),
    onError: (e: unknown, { id }: { id: string }) => {
      toast.error("Couldn’t save that", { description: errorText(e) });
      dropOptimistic(qc, id);
    },
    onSettled: (_d: unknown, e: unknown, v: { id: string }) => {
      qc.invalidateQueries({ queryKey: ["reminders"] });
      invalidatePeople(qc, v.id, e ? undefined : {});
    },
  };
  qc.setMutationDefaults<PersonDetailApi, Error, ApproachVars>(MUT.approachPerson, {
    ...journey,
    mutationFn: ({ id, completionId, noteId }: ApproachVars) => api.post<PersonDetailApi>(`/api/people/${id}/approach`, { completionId, noteId }),
    onMutate: async ({ id, completionId, noteId, notePreview, message }: ApproachVars) => {
      const now = new Date().toISOString();
      const note = noteId && notePreview ? { id: noteId, ...notePreview } : null;
      patchCached(qc, id, { lastInteractionAt: now });
      applyHistoryChange(qc, id, {
        type: "add",
        entry: { id: completionId, personId: id, reminderId: null, noteId: noteId ?? null, message, dueAt: now, recurrence: "none", via: "app", completedAt: now, note } as unknown as HistoryEntry,
      });
    },
  });
  qc.setMutationDefaults<PersonDetailApi, Error, MeetVars>(MUT.meetPerson, {
    ...journey,
    mutationFn: ({ id, metAt }: MeetVars) => api.post<PersonDetailApi>(`/api/people/${id}/meet`, { metAt }),
    onMutate: async ({ id, metAt }: MeetVars) => {
      const now = new Date().toISOString();
      const day = new Date(`${metAt}T12:00`).toISOString();
      const before = qc.getQueryData<PersonIndexRow[]>(keys.peopleIndex())?.find((r) => r.id === id)?.lastInteractionAt;
      const last = Math.max(Date.parse(day < now ? day : now), before ? +new Date(before) : 0);
      patchCached(qc, id, { stage: "network", joinedAt: now, metAt, lastInteractionAt: new Date(last).toISOString(), nextFollowupAt: null });
      qc.setQueryData<PersonDetailApi>(keys.person(id), (p) => (p ? { ...p, reminders: [] } : p));
      removeReminderRows(qc, id);
    },
  });
  qc.setMutationDefaults<PersonDetailApi, Error, { id: string }>(MUT.unmeetPerson, {
    ...journey,
    mutationFn: ({ id }: { id: string }) => api.delete<PersonDetailApi>(`/api/people/${id}/meet`),
    onMutate: async ({ id }: { id: string }) => {
      const row = qc.getQueryData<PersonIndexRow[]>(keys.peopleIndex())?.find((r) => r.id === id);
      patchCached(qc, id, { stage: "to_meet", joinedAt: null, ...(row?.joinedAt ? { metAt: null } : {}) });
    },
  });
  registerTaxonomyMutations(qc);
  registerListMutations(qc);
  registerReminderMutations(qc);
}

/**
 * A person can only go on a list the server has. Usually their write waits in the new list's scope,
 * but not when they had one queued already, or when there are two new lists.
 */
async function afterLists<T>(qc: QueryClient, listIds: readonly string[] | undefined, send: () => Promise<T>): Promise<T> {
  const creating = qc.getMutationCache().findAll({ mutationKey: LIST_MUT.create, status: "pending" }).map((m) => (m.state.variables as { id: string }).id);
  const waitFor = listIds?.find((id) => creating.includes(id));
  if (waitFor) throw new ParentPendingError(listEntity(waitFor));
  return send();
}

/** Entities a person write references that may still be queued: new activities and lists, the introducer, a note. */
function personDeps(variables: unknown): string[] {
  const v = variables as (Partial<PersonInput> & { patch?: PersonPatch; noteId?: string | null }) | string | undefined;
  if (!v || typeof v === "string") return [];
  const fields = v.patch ?? v;
  return [...(fields.activityIds ?? []).map(activityEntity), ...(fields.listIds ?? []).map(listEntity), personEntity(fields.introducedById), noteEntity(v.noteId)].filter((e): e is string => !!e);
}

/**
 * Runs a person mutation through its defaults, serialized with other writes to the same person —
 * and behind a new activity or introducer it references whose create is still queued.
 */
function runPerson<TData, TVars>(qc: QueryClient, mutationKey: readonly unknown[], variables: TVars, personId: string): Promise<TData> {
  const scope = scopeFor(qc, `person:${personId}`, personDeps(variables));
  const mutation = qc.getMutationCache().build<TData, Error, TVars, unknown>(qc, { mutationKey, scope: { id: scope } });
  return mutation.execute(variables);
}

/** Bulk person writes share one scope, so a restore never overtakes the removal it undoes. */
function runBulk(qc: QueryClient, mutationKey: readonly unknown[], ids: string[]): Promise<BulkPeopleResult> {
  const mutation = qc.getMutationCache().build<BulkPeopleResult, Error, string[], unknown>(qc, { mutationKey, scope: { id: "people:bulk" } });
  return mutation.execute(ids);
}

const ignore = () => {};

/**
 * Fire-and-forget person writes: the cache (detail + index) updates instantly, requests run in
 * the background in per-person order (create → edits → delete), offline writes replay on reconnect.
 */
export function personWrites(qc: QueryClient) {
  return {
    /** Creates a person and returns their (client-generated) id — navigate to it right away. */
    create(input: PersonInput): string {
      const id = input.id ?? crypto.randomUUID();
      runPerson(qc, MUT.createPerson, { ...input, id }, id).catch(ignore);
      return id;
    },
    update(id: string, patch: PersonPatch) {
      runPerson(qc, MUT.updatePerson, { id, patch }, id).catch(ignore);
    },
    remove(id: string) {
      runPerson(qc, MUT.deletePerson, id, id).catch(ignore);
    },
    approach(vars: ApproachVars) {
      runPerson(qc, MUT.approachPerson, vars, vars.id).catch(ignore);
    },
    meet(id: string, metAt: string) {
      runPerson(qc, MUT.meetPerson, { id, metAt }, id).catch(ignore);
    },
    /** Back to To meet: the undo of `meet`, or for someone added as a contact too early. */
    unmeet(id: string) {
      runPerson(qc, MUT.unmeetPerson, { id }, id).catch(ignore);
    },
    restore(id: string): Promise<PersonDetailApi> {
      return runPerson<PersonDetailApi, string>(qc, MUT.restorePerson, id, id);
    },
    /** Removes several people (one request per BULK_MAX). The list updates at once; offline it queues. */
    removeMany(ids: readonly string[]) {
      for (const batch of bulkBatches(ids)) runBulk(qc, MUT.deletePeople, batch).catch(ignore);
    },
    /** Restores several people → the ids that came back. */
    async restoreMany(ids: readonly string[]): Promise<string[]> {
      const results = await Promise.all(bulkBatches(ids).map((batch) => runBulk(qc, MUT.restorePeople, batch)));
      return results.flatMap((r) => r.ids);
    },
    /** Merges `id` into `into`, behind the duplicate's queued writes (else the kept person's). Rejects (and toasts) offline. */
    merge(id: string, into: string): Promise<MergePeopleResult> {
      const scope = scopeFor(qc, `person:${id}`, [personEntity(into)]);
      const mutation = qc.getMutationCache().build<MergePeopleResult, Error, MergePeopleVars, unknown>(qc, { mutationKey: MUT.mergePeople, scope: { id: scope } });
      return mutation.execute({ id, into });
    },
  };
}

/** `personWrites` for components. */
export function usePersonWrites() {
  const qc = useQueryClient();
  return useMemo(() => personWrites(qc), [qc]);
}

/* ---------- v1-compatible hooks ---------- */

/**
 * Creates a person. A client-generated id is attached at call time, so retries and offline replays
 * after a reload hit the same id (the server treats repeats as idempotent).
 */
export function useCreatePerson() {
  const m = useMutation<PersonDetailApi, Error, CreatePersonVars>({ mutationKey: MUT.createPerson });
  return { ...m, mutate: (input: PersonInput, opts?: Parameters<typeof m.mutate>[1]) => m.mutate({ ...input, id: input.id ?? crypto.randomUUID() }, opts) };
}

export function useUpdatePerson(id: string) {
  const m = useMutation<PersonDetailApi, Error, UpdatePersonVars>({ mutationKey: MUT.updatePerson, scope: { id: `person:${id}` } });
  return { ...m, mutate: (patch: PersonPatch, opts?: Parameters<typeof m.mutate>[1]) => m.mutate({ id, patch }, opts) };
}

export function useDeletePerson() {
  return useMutation<unknown, Error, string>({ mutationKey: MUT.deletePerson });
}

export function useRestorePerson() {
  return useMutation<PersonDetailApi, Error, string>({ mutationKey: MUT.restorePerson });
}
