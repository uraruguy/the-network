import { dehydrate, onlineManager, QueryClient, QueryObserver, type Mutation } from "@tanstack/react-query";
import type { PersistedClient } from "@tanstack/react-query-persist-client";
import { del, get, set } from "idb-keyval";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api";
import { registerChatMutations } from "@/lib/queries/chat";
import { noteDocQuery } from "@/lib/queries/notes";
import { personDetailQuery } from "@/lib/queries/people";
import { asLastSuccess, isReplayableWrite, makePersister, makeQueryClient, mergeLateCache, PERSIST_MAX_AGE, PERSIST_THROTTLE_MS, resumeInFlight, shouldPersistMutation, shouldPersistQuery, STORAGE_WAIT_MS } from "./queryClient";

vi.mock("idb-keyval", () => ({ createStore: () => vi.fn(), get: vi.fn(), set: vi.fn(async () => {}), del: vi.fn(async () => {}) }));

function persisted(qc: QueryClient, key: readonly unknown[]) {
  return shouldPersistQuery(qc.getQueryCache().find({ queryKey: key, exact: true })!);
}

it("tries a failed load once more, but not one that got no answer in time", async () => {
  const tries = async (error: Error) => {
    const queryFn = vi.fn(() => Promise.reject(error));
    await makeQueryClient().fetchQuery({ queryKey: ["x"], queryFn, retry: makeQueryClient().getDefaultOptions().queries!.retry, retryDelay: 0 }).catch(() => {});
    return queryFn.mock.calls.length;
  };
  expect(await tries(new ApiError(500, "error", "Broken"))).toBe(2);
  expect(await tries(new DOMException("The request timed out.", "TimeoutError") as Error)).toBe(1);
});

it("holds a person and a note, which have retry rules of their own, to the same", () => {
  const late = new DOMException("The request timed out.", "TimeoutError") as Error;
  for (const { retry } of [personDetailQuery("p"), noteDocQuery("n")]) {
    const again = retry as (failures: number, error: Error) => boolean;
    expect(again(0, late)).toBe(false);
    expect(again(0, new ApiError(500, "error", "Broken"))).toBe(true);
    expect(again(0, new ApiError(404, "not_found", "Not found"))).toBe(false);
  }
});

describe("shouldPersistQuery", () => {
  it("keeps the last good data when a refetch failed, and unsynced note words even without data status", async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    qc.setQueryData(["people", "index"], [{ id: "a" }]);
    await qc.fetchQuery({ queryKey: ["people", "index"], queryFn: () => Promise.reject(new Error("timeout")), staleTime: 0 }).catch(() => {});
    expect(qc.getQueryState(["people", "index"])!.status).toBe("error");
    expect(persisted(qc, ["people", "index"])).toBe(true);
    qc.setQueryData(["note", "n1"], { id: "n1", syncPending: true }, { updatedAt: Date.now() - 2 * PERSIST_MAX_AGE });
    expect(persisted(qc, ["note", "n1"])).toBe(true);
  });

  it("stores a failed refetch as its last success", () => {
    const query = (status: "success" | "error", data: unknown) => ({ queryKey: ["k"], queryHash: "k", state: { status, data, error: status === "error" ? new Error("x") : null, fetchStatus: "fetching" } });
    const client = { timestamp: 1, buster: "", clientState: { mutations: [], queries: [query("error", [1]), query("error", undefined), query("success", [2])] } } as unknown as PersistedClient;
    const [failed, empty, ok] = asLastSuccess(client).clientState.queries;
    expect(failed!.state).toMatchObject({ status: "success", error: null, fetchStatus: "idle", data: [1] });
    expect(empty!.state.status).toBe("error");
    expect(ok).toBe(client.clientState.queries[2]);
  });

  it("persists ordinary successful queries", () => {
    const qc = new QueryClient();
    qc.setQueryData(["people", "index"], []);
    qc.setQueryData(["note", "n1"], { id: "n1" });
    expect(persisted(qc, ["people", "index"])).toBe(true);
    expect(persisted(qc, ["note", "n1"])).toBe(true);
  });

  it("never persists chat transcripts, security data, city lookups or searches — meta or not", () => {
    const qc = new QueryClient();
    for (const key of [["chat", "thread", "t1"], ["chat", "threads"], ["security", "overview"], ["connected-apps"], ["cities", "lju"], ["people", "search", {}], ["notes", "search", "q", null], ["import-review", "item", "i1"], ["import-review", "queue", "apple-notes"]]) {
      qc.setQueryData(key, { x: 1 });
      expect(persisted(qc, key)).toBe(false);
    }
  });

  it("honours meta.persist = false, also for entries created by setQueryData under chat defaults", () => {
    const qc = new QueryClient();
    registerChatMutations(qc);
    qc.setQueryData(["chat", "thread", "t2"], { messages: [] });
    expect(qc.getQueryCache().find({ queryKey: ["chat", "thread", "t2"] })!.meta).toEqual({ persist: false });
    qc.setQueryDefaults(["volatile"], { meta: { persist: false } });
    qc.setQueryData(["volatile", 1], 1);
    expect(persisted(qc, ["volatile", 1])).toBe(false);
  });

  it("sheds entries not refreshed for PERSIST_MAX_AGE — except notes with unsynced words, and while offline", () => {
    const qc = new QueryClient();
    const old = Date.now() - PERSIST_MAX_AGE - 60_000;
    qc.setQueryData(["person", "p1"], { id: "p1" }, { updatedAt: old });
    qc.setQueryData(["person", "p2"], { id: "p2" }, { updatedAt: Date.now() - PERSIST_MAX_AGE + 60_000 });
    qc.setQueryData(["note", "n1"], { id: "n1" }, { updatedAt: old });
    qc.setQueryData(["note", "n2"], { id: "n2", syncPending: true }, { updatedAt: old });
    qc.setQueryData(["note", "n3"], { id: "n3", localOnly: true }, { updatedAt: old });
    expect([["person", "p1"], ["person", "p2"], ["note", "n1"], ["note", "n2"], ["note", "n3"]].map((k) => persisted(qc, k))).toEqual([false, true, false, true, true]);
    onlineManager.setOnline(false);
    try {
      expect(persisted(qc, ["person", "p1"])).toBe(true);
    } finally {
      onlineManager.setOnline(true);
    }
  });
});

describe("makePersister", () => {
  const snapshot = (n: number) => ({ timestamp: n, buster: "v2", clientState: { queries: [], mutations: [] } }) as PersistedClient;
  const written = () => vi.mocked(set).mock.calls.map(([, json]) => (JSON.parse(json as string) as PersistedClient).timestamp);

  beforeEach(() => {
    vi.useFakeTimers();
    vi.mocked(set).mockClear();
  });
  afterEach(() => vi.useRealTimers());

  it("never serialises inside the change: the newest snapshot is written once the thread is idle", async () => {
    const p = makePersister();
    void p.persistClient(snapshot(1));
    void p.persistClient(snapshot(2));
    expect(set).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(100);
    expect(written()).toEqual([2]);
  });

  it("writes at most once per throttle window", async () => {
    const p = makePersister();
    void p.persistClient(snapshot(1));
    await vi.advanceTimersByTimeAsync(100);
    void p.persistClient(snapshot(2));
    void p.persistClient(snapshot(3));
    await vi.advanceTimersByTimeAsync(PERSIST_THROTTLE_MS / 2);
    expect(written()).toEqual([1]);
    await vi.advanceTimersByTimeAsync(PERSIST_THROTTLE_MS);
    expect(written()).toEqual([1, 3]);
  });

  it("flush writes the newest snapshot at once, then only when something changed", async () => {
    const p = makePersister();
    await p.flush();
    expect(set).not.toHaveBeenCalled();
    void p.persistClient(snapshot(1));
    void p.flush();
    expect(written()).toEqual([1]);
    await p.flush();
    await vi.advanceTimersByTimeAsync(PERSIST_THROTTLE_MS * 2);
    expect(written()).toEqual([1]);
    void p.persistClient(snapshot(2));
    void p.flush();
    expect(written()).toEqual([1, 2]);
  });

  it("tries a failed write again on the next flush", async () => {
    const p = makePersister();
    vi.mocked(set).mockRejectedValueOnce(new Error("QuotaExceededError"));
    void p.persistClient(snapshot(1));
    await p.flush();
    await p.flush();
    expect(written()).toEqual([1, 1]);
  });

  it("starts without the stored cache when the browser's storage never answers", async () => {
    vi.mocked(get).mockReturnValueOnce(new Promise(() => {}));
    vi.mocked(del).mockReturnValueOnce(new Promise(() => {}));
    const p = makePersister();
    const restored = vi.fn();
    void Promise.resolve(p.restoreClient()).then(restored);
    await vi.advanceTimersByTimeAsync(STORAGE_WAIT_MS + 500);
    expect(restored).toHaveBeenCalledWith(undefined);
    const removed = vi.fn();
    void Promise.resolve(p.removeClient()).then(removed);
    await vi.advanceTimersByTimeAsync(STORAGE_WAIT_MS);
    expect(removed).toHaveBeenCalled();
  });

  it("hands over a stored cache that arrives late, and never writes over it before that", async () => {
    let answer!: (json: string) => void;
    vi.mocked(get).mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    const onLate = vi.fn();
    const p = makePersister(onLate);
    void p.restoreClient();
    await vi.advanceTimersByTimeAsync(STORAGE_WAIT_MS + 500);
    void p.persistClient(snapshot(2));
    await p.flush();
    await vi.advanceTimersByTimeAsync(PERSIST_THROTTLE_MS * 2);
    expect(set).not.toHaveBeenCalled();
    onLate.mockImplementation(() => void p.persistClient(snapshot(3)));
    answer(JSON.stringify(snapshot(1)));
    await vi.advanceTimersByTimeAsync(PERSIST_THROTTLE_MS);
    expect(onLate).toHaveBeenCalledWith(snapshot(1));
    expect(written()).toEqual([3]);
  });

  it("reads once more when the first read fails, so the stored cache isn't dropped", async () => {
    vi.mocked(get).mockRejectedValueOnce(new Error("UnknownError")).mockResolvedValueOnce(JSON.stringify(snapshot(1)));
    const restored = Promise.resolve(makePersister().restoreClient());
    await vi.advanceTimersByTimeAsync(1000);
    expect(await restored).toEqual(snapshot(1));
  });

  it("writes again after a late read that failed", async () => {
    let fail!: (e: Error) => void;
    vi.mocked(get).mockReturnValueOnce(new Promise((_, reject) => (fail = reject))).mockRejectedValueOnce(new Error("UnknownError"));
    const p = makePersister();
    void p.restoreClient();
    await vi.advanceTimersByTimeAsync(STORAGE_WAIT_MS + 500);
    void p.persistClient(snapshot(2));
    fail(new Error("UnknownError"));
    await vi.advanceTimersByTimeAsync(PERSIST_THROTTLE_MS * 2);
    expect(written()).toEqual([2]);
  });
});

describe("mergeLateCache", () => {
  const idle = { context: undefined, data: undefined, error: null, failureCount: 0, failureReason: null, submittedAt: 0 };
  const stored = (qc: QueryClient, age = 0): PersistedClient => ({ timestamp: Date.now() - age, buster: "v2", clientState: dehydrate(qc) });

  it("keeps newer data, adds what is missing, and brings back unsynced words and unsent writes", () => {
    const old = new QueryClient();
    const updatedAt = Date.now() - 60_000;
    old.setQueryData(["people", "index"], ["old"], { updatedAt });
    old.setQueryData(["person", "p1"], { id: "p1" }, { updatedAt });
    old.setQueryData(["note", "n1"], { id: "n1", contentText: "mine", syncPending: true }, { updatedAt });
    old.setQueryData(["note", "n2"], { id: "n2", contentText: "older", syncPending: true }, { updatedAt });
    old.getMutationCache().build(old, { mutationKey: ["people", "update"] }, { ...idle, status: "pending", isPaused: true, variables: { id: "p1" } });
    const qc = new QueryClient();
    qc.setQueryData(["people", "index"], ["new"]);
    qc.setQueryData(["note", "n1"], { id: "n1", contentText: "server" });
    qc.setQueryData(["note", "n2"], { id: "n2", contentText: "newer", syncPending: true });
    mergeLateCache(qc, stored(old));
    expect(qc.getQueryData(["people", "index"])).toEqual(["new"]);
    expect(qc.getQueryData(["person", "p1"])).toEqual({ id: "p1" });
    expect(qc.getQueryData(["note", "n1"])).toMatchObject({ contentText: "mine", syncPending: true });
    expect(qc.getQueryData(["note", "n2"])).toMatchObject({ contentText: "newer" });
    expect(qc.getMutationCache().getAll().map((m) => m.state.variables)).toEqual([{ id: "p1" }]);
  });

  it("gives unsynced words a note of their own when the note was written again meanwhile", () => {
    const old = new QueryClient();
    old.setQueryData(["note", "n1"], { id: "n1", personId: "p1", contentText: "offline words", syncPending: true, baseVersions: ["v1"] });
    const queued = (id: string, body: object) => old.getMutationCache().build(old, { mutationKey: ["notes", "upsert"] }, { ...idle, status: "pending", isPaused: true, variables: { id, body } });
    queued("n1", { contentText: "offline words" });
    queued("n1", { pinned: true });
    queued("n2", { contentText: "another note" });
    const qc = new QueryClient();
    qc.setQueryData(["note", "n1"], { id: "n1", contentText: "newer words" });
    qc.getMutationCache().build(qc, { mutationKey: ["notes", "upsert"] }, { ...idle, status: "success", isPaused: false, variables: { id: "n1", body: { contentText: "newer words" } } });
    mergeLateCache(qc, stored(old));
    expect(qc.getQueryData(["note", "n1"])).toMatchObject({ contentText: "newer words" });
    const copy = qc.getQueryCache().getAll().map((q) => q.state.data as { id: string }).find((d) => d.id !== "n1");
    expect(copy).toMatchObject({ personId: "p1", contentText: "offline words", syncPending: true, localOnly: true });
    expect(qc.getQueryData(["note", copy!.id])).toBe(copy);
    expect(qc.getMutationCache().getAll().filter((m) => m.state.status === "pending").map((m) => m.state.variables)).toEqual([
      { id: "n1", body: { pinned: true } },
      { id: "n2", body: { contentText: "another note" } },
    ]);
  });

  it("keeps an open note as it is when the stored one has no words of its own", () => {
    const old = new QueryClient();
    const words = { contentText: "same", contentMd: "same" };
    old.setQueryData(["note", "pinned"], { id: "pinned", ...words, pinned: true, syncPending: true });
    old.setQueryData(["note", "landed"], { id: "landed", ...words, syncPending: true, baseVersions: ["v1"] });
    old.setQueryData(["note", "draft"], { id: "draft", contentText: "", contentMd: "", syncPending: true, localOnly: true });
    const queued = (id: string, body: object) => old.getMutationCache().build(old, { mutationKey: ["notes", "upsert"] }, { ...idle, status: "pending", isPaused: true, variables: { id, body } });
    queued("pinned", { pinned: true });
    queued("landed", words);
    const qc = new QueryClient();
    for (const id of ["pinned", "landed", "draft"]) {
      qc.setQueryData(["note", id], { id, ...words });
      new QueryObserver(qc, { queryKey: ["note", id], enabled: false }).subscribe(() => {});
    }
    mergeLateCache(qc, stored(old));
    expect(qc.getQueryCache().getAll().map((q) => q.state.data)).toEqual(["pinned", "landed", "draft"].map((id) => ({ id, ...words })));
    expect(qc.getMutationCache().getAll().map((m) => m.state.variables)).toEqual([{ id: "pinned", body: { pinned: true } }]);
  });

  it("does not delete a note whose words were saved after the deletion", () => {
    const old = new QueryClient();
    for (const id of ["n1", "n2"]) old.getMutationCache().build(old, { mutationKey: ["notes", "delete"] }, { ...idle, status: "pending", isPaused: true, variables: { id } });
    const qc = new QueryClient();
    qc.getMutationCache().build(qc, { mutationKey: ["notes", "upsert"] }, { ...idle, status: "success", isPaused: false, variables: { id: "n1", content: true, body: { contentText: "new" } } });
    mergeLateCache(qc, stored(old));
    expect(qc.getMutationCache().getAll().slice(1).map((m) => m.state.variables)).toEqual([{ id: "n2" }]);
  });

  it("does not undo a field changed since the start with an older unsent change", () => {
    const old = new QueryClient();
    const queued = (id: string, patch: object) => old.getMutationCache().build(old, { mutationKey: ["people", "update"] }, { ...idle, status: "pending", isPaused: true, variables: { id, patch } });
    queued("p1", { company: "OLD", headline: "X" });
    queued("p1", { company: "OLDER" });
    queued("p2", { company: "Other" });
    const qc = new QueryClient();
    qc.getMutationCache().build(qc, { mutationKey: ["people", "update"] }, { ...idle, status: "success", isPaused: false, variables: { id: "p1", patch: { company: "NEW" } } });
    mergeLateCache(qc, stored(old));
    expect(qc.getMutationCache().getAll().slice(1).map((m) => m.state.variables)).toEqual([
      { id: "p1", patch: { headline: "X" } },
      { id: "p2", patch: { company: "Other" } },
    ]);
  });

  it("ignores a cache past its age", () => {
    const old = new QueryClient();
    old.setQueryData(["person", "p1"], { id: "p1" });
    const qc = new QueryClient();
    mergeLateCache(qc, stored(old, PERSIST_MAX_AGE + 1));
    expect(qc.getQueryCache().getAll()).toEqual([]);
  });
});

describe("persisting writes", () => {
  const m = (mutationKey: unknown[], state: Partial<Mutation["state"]>) => ({ options: { mutationKey }, state: { status: "pending", isPaused: false, variables: undefined, ...state } }) as unknown as Mutation;

  it("keeps paused writes, and in-flight ones that are safe to send again", () => {
    expect(shouldPersistMutation(m(["inbox", "x"], { isPaused: true }))).toBe(true);
    expect(shouldPersistMutation(m(["notes", "upsert"], { variables: { id: "n1" } }))).toBe(true);
    expect(shouldPersistMutation(m(["people", "create"], { variables: { id: "p1" } }))).toBe(true);
    expect(shouldPersistMutation(m(["notes", "upsert"], { status: "success" }))).toBe(false);
    expect(shouldPersistMutation(m(["inbox", "x"], {}))).toBe(false);
  });

  it("keeps every write the server refused because the session had lapsed", () => {
    const refused = (status: number) => m(["reminders", "action"], { variables: { id: "r", action: "done" }, failureReason: new ApiError(status, "error", "No") });
    expect(shouldPersistMutation(refused(401))).toBe(true);
    expect(shouldPersistMutation(refused(500))).toBe(false);
  });

  it("never replays completing a follow-up (a repeat would skip a recurrence)", () => {
    expect(isReplayableWrite(["reminders", "action"], { id: "r", action: "done" })).toBe(false);
    expect(isReplayableWrite(["reminders", "action"], { id: "r", action: "reschedule" })).toBe(true);
    expect(isReplayableWrite(["reminders", "create"], { id: "r" })).toBe(true);
    expect(isReplayableWrite(undefined, {})).toBe(false);
  });

  it("never replays or persists a merge in flight (online-only)", () => {
    expect(isReplayableWrite(["people", "merge"], { id: "a", into: "b" })).toBe(false);
    expect(isReplayableWrite(["people", "update"], { id: "a" })).toBe(true);
    expect(shouldPersistMutation(m(["people", "merge"], { variables: { id: "a", into: "b" } }))).toBe(false);
  });

  it("restores in-flight writes as paused so they resume with the rest", () => {
    const client = {
      timestamp: 1,
      buster: "v2",
      clientState: {
        queries: [],
        mutations: [
          { mutationKey: ["notes", "upsert"], state: { status: "pending", isPaused: false } },
          { mutationKey: ["people", "update"], state: { status: "pending", isPaused: true } },
        ],
      },
    } as unknown as PersistedClient;
    expect(resumeInFlight(client).clientState.mutations.map((x) => x.state.isPaused)).toEqual([true, true]);
  });
});
