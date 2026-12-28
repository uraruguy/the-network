import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { keys } from "./keys";
import { LIST_MUT } from "./lists";
import { personDetailQuery, personWrites, prefetchPerson, registerPeopleMutations } from "./people";
import { applyHistoryChange, applyReminderChange } from "./reminders";
import type { PersonDetailApi, PersonIndexRow } from "./types";
import { retryWrite } from "./write-order";

/** Person reads around queued writes, and what a confirmed save refreshes. */

vi.mock("@/components/ui/Toast", () => ({ toast: Object.assign(vi.fn(), { error: vi.fn(), undo: vi.fn(), success: vi.fn() }) }));

const A = "11111111-1111-4111-8111-111111111111";
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const detail = (displayName: string) =>
  ({ id: A, displayName, avatarUrl: null, headline: null, company: null, categoryIds: [], activityIds: [], tagIds: [], tags: [], notes: [], notesCount: 0, reminders: [], homeLocation: null }) as unknown as PersonDetailApi;

type Fetch = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;
let qc: QueryClient;
let fetchMock: ReturnType<typeof vi.fn<Fetch>>;
const gets = () => fetchMock.mock.calls.filter(([, init]) => (init?.method ?? "GET") === "GET").length;
const invalidated = (key: readonly unknown[]) => qc.getQueryState(key)?.isInvalidated;

beforeEach(() => {
  qc = new QueryClient();
  registerPeopleMutations(qc);
  qc.setQueryData(keys.peopleIndex(), [{ id: A, displayName: "Ana" }] as PersonIndexRow[]);
  qc.setQueryData(keys.person(A), detail("Ana"));
  qc.setQueryData(keys.tags(), []);
  qc.setQueryData(keys.taxonomy(), {});
  fetchMock = vi.fn<Fetch>(async () => json(200, detail("Server")));
  vi.spyOn(globalThis, "fetch").mockImplementation(fetchMock);
});
afterEach(() => {
  vi.restoreAllMocks();
  qc.clear();
});

describe("person detail while a write is queued", () => {
  it("serves the cached (optimistic) detail instead of the server's, and isn't prefetched", async () => {
    fetchMock.mockImplementation(() => new Promise(() => {})); // the PATCH never lands (offline)
    personWrites(qc).update(A, { displayName: "Ana N." });
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledOnce());
    const read = await qc.fetchQuery({ ...personDetailQuery(A), staleTime: 0 });
    expect(read.displayName).toBe("Ana N.");
    prefetchPerson(qc, A);
    expect(gets()).toBe(0);
  });

  it("fetches the server's detail otherwise", async () => {
    const read = await qc.fetchQuery({ ...personDetailQuery(A), staleTime: 0 });
    expect(read.displayName).toBe("Server");
    expect(gets()).toBe(1);
  });
});

describe("after a person save", () => {
  it("keeps the index (the answer is already in it) and taxonomy lists the save didn't touch", async () => {
    personWrites(qc).update(A, { displayName: "Ana N." });
    await vi.waitFor(() => expect(qc.isMutating()).toBe(0));
    expect(qc.getQueryData<PersonIndexRow[]>(keys.peopleIndex())![0]!.displayName).toBe("Server");
    expect([invalidated(keys.peopleIndex()), invalidated(keys.tags()), invalidated(keys.taxonomy()), invalidated(keys.person(A))]).toEqual([false, false, false, true]);
  });

  it("refreshes tags when the save changed them, and everything when it failed", async () => {
    personWrites(qc).update(A, { tagNames: ["vc"] });
    await vi.waitFor(() => expect(qc.isMutating()).toBe(0));
    expect([invalidated(keys.peopleIndex()), invalidated(keys.tags()), invalidated(keys.taxonomy())]).toEqual([false, true, true]);

    qc.setQueryData(keys.tags(), []);
    fetchMock.mockImplementation(async () => json(422, { error: "invalid", message: "nope" }));
    personWrites(qc).update(A, { displayName: "" });
    await vi.waitFor(() => expect(qc.isMutating()).toBe(0));
    expect([invalidated(keys.peopleIndex()), invalidated(keys.tags())]).toEqual([true, true]);
  });
});

describe("review regressions", () => {
  it("rolls a rejected edit back on screen (the failed write no longer guards the detail)", async () => {
    const unsub = new QueryObserver(qc, { ...personDetailQuery(A), staleTime: 30_000 }).subscribe(() => {});
    let fail!: (r: Response) => void;
    fetchMock.mockImplementation((_u, init) => ((init?.method ?? "GET") === "GET" ? Promise.resolve(json(200, detail("Ana"))) : new Promise((r) => (fail = r))));
    personWrites(qc).update(A, { displayName: "Rejected" });
    await vi.waitFor(() => expect(qc.getQueryData<PersonDetailApi>(keys.person(A))!.displayName).toBe("Rejected"));
    fail(json(422, { error: "invalid", message: "nope" }));
    await vi.waitFor(() => expect(qc.getQueryData<PersonDetailApi>(keys.person(A))!.displayName).toBe("Ana"));
    expect(gets()).toBe(1);
    unsub();
  });

  it("refetches the index when a read of it was in flight while writes settled one after another", async () => {
    const B = "22222222-2222-4222-8222-222222222222";
    qc.setQueryData(keys.person(B), { ...detail("Bo"), id: B });
    const gate: Record<string, (r: Response) => void> = {};
    let indexGets = 0;
    fetchMock.mockImplementation((u, init) => {
      const url = String(u);
      if ((init?.method ?? "GET") === "GET" && url === "/api/people") return new Promise((r) => (gate[`idx${++indexGets}`] = r));
      return new Promise((r) => (gate[url] = r));
    });
    const unsub = new QueryObserver(qc, { queryKey: keys.peopleIndex(), queryFn: () => fetch("/api/people").then((r) => r.json()), staleTime: 5 * 60_000 }).subscribe(() => {});
    void qc.invalidateQueries({ queryKey: keys.peopleIndex() });
    await vi.waitFor(() => expect(gate.idx1).toBeTruthy());
    personWrites(qc).update(A, { displayName: "Ana N." });
    personWrites(qc).update(B, { displayName: "Bo N." });
    await vi.waitFor(() => expect(gate[`/api/people/${A}`] && gate[`/api/people/${B}`]).toBeTruthy());
    gate[`/api/people/${A}`]!(json(200, detail("Ana N.")));
    await vi.waitFor(() => expect(qc.isMutating()).toBe(1));
    gate.idx1!(json(200, [{ id: A, displayName: "Ana" }]));
    gate[`/api/people/${B}`]!(json(200, { ...detail("Bo N."), id: B }));
    await vi.waitFor(() => expect(indexGets).toBe(2));
    unsub();
  });
});

describe("someone whose profile was never opened", () => {
  const row = () => qc.getQueryData<PersonIndexRow[]>(keys.peopleIndex())![0]!;
  beforeEach(() => qc.removeQueries({ queryKey: keys.person(A) }));

  it("shows a list change at once, so a second quick tap builds on the first", async () => {
    fetchMock.mockImplementation(() => new Promise(() => {}));
    personWrites(qc).update(A, { listIds: ["l1"] });
    await vi.waitFor(() => expect(row().listIds).toEqual(["l1"]));
  });

  it("keeps when they were last approached when an entry goes and the rest isn't known", () => {
    qc.setQueryData(keys.peopleIndex(), [{ id: A, approachedAt: "2026-12-01T10:00:00.000Z" }]);
    applyHistoryChange(qc, A, { type: "remove", id: "c1" });
    expect(row().approachedAt).toBe("2026-12-01T10:00:00.000Z");
  });

  it("moves their next follow-up with their reminders", () => {
    const due = (id: string, dueAt: string) => ({ id, personId: A, dueAt, recurrence: "none", recurrenceDays: null, message: null, status: "open" });
    qc.setQueryData(keys.reminders({}), [due("r1", "2026-12-28T08:00:00.000Z"), due("r2", "2027-01-05T08:00:00.000Z")]);
    applyReminderChange(qc, A, { type: "remove", id: "r1" });
    expect(row().nextFollowupAt).toBe("2027-01-05T08:00:00.000Z");
    applyReminderChange(qc, A, { type: "remove", id: "r2" });
    expect(row().nextFollowupAt).toBeNull();
  });
});

describe("rejected and waiting writes", () => {
  it("goes back to the server's version when \"We met\" is refused", async () => {
    const observer = new QueryObserver(qc, personDetailQuery(A));
    const stop = observer.subscribe(() => {});
    fetchMock.mockImplementation(async (_url, init) => (init?.method === "POST" ? json(422, { error: "invalid", message: "No" }) : json(200, { ...detail("Ana"), stage: "to_meet" })));
    personWrites(qc).meet(A, "2026-12-01");
    await vi.waitFor(() => expect(qc.getQueryData<PersonDetailApi>(keys.person(A))?.stage).toBe("network"));
    await vi.waitFor(() => expect(qc.getQueryData<PersonDetailApi>(keys.person(A))?.stage).toBe("to_meet"));
    stop();
  });

  it("doesn't send someone onto a list the server doesn't have yet", async () => {
    qc.setDefaultOptions({ mutations: { retry: retryWrite } });
    let listLands = () => {};
    fetchMock.mockImplementation((url) => (String(url).includes("/api/lists") ? new Promise((resolve) => (listLands = () => resolve(json(200, { id: "l1" })))) : Promise.resolve(json(200, detail("Ana")))));
    const sent = () => fetchMock.mock.calls.filter(([, init]) => init?.method === "PATCH").length;
    qc.getMutationCache().build(qc, { mutationKey: LIST_MUT.create, scope: { id: "list:l1" } }).execute({ id: "l1", name: "Porto" }).catch(() => {});
    qc.getMutationCache().build(qc, { mutationKey: ["people", "update"], scope: { id: `person:${A}` } }).execute({ id: A, patch: { listIds: ["l1"] } }).catch(() => {});
    await new Promise((r) => setTimeout(r, 50));
    expect(sent()).toBe(0);
    listLands();
    await vi.waitFor(() => expect(sent()).toBe(1), { timeout: 3000 });
  });
});
