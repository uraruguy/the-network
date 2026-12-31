// @vitest-environment happy-dom
import type { PersistedClient } from "@tanstack/react-query-persist-client";
import { get, set } from "idb-keyval";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { deleteStorage, makePersister, stopSaving, STORAGE_WAIT_MS } from "./queryClient";

const { connection } = vi.hoisted(() => ({ connection: { close: vi.fn(), onversionchange: undefined as undefined | (() => void) } }));
vi.mock("idb-keyval", () => ({
  createStore: () => async (_mode: string, run: (s: unknown) => unknown) => run({ transaction: { db: connection } }),
  get: vi.fn((_key: string, store: (mode: string, run: () => unknown) => unknown) => store("readonly", () => undefined)),
  set: vi.fn(async () => {}),
  del: vi.fn(async () => {}),
}));

const reload = vi.fn();
beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("location", { reload });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("lets the database go and reloads when another window signs out", async () => {
  void makePersister().restoreClient();
  await vi.advanceTimersByTimeAsync(1000);
  expect(get).toHaveBeenCalled();
  connection.onversionchange!();
  expect(connection.close).toHaveBeenCalledOnce();
  expect(reload).toHaveBeenCalledOnce();
});

it("waits for the main thread only when something is stored", async () => {
  vi.stubGlobal("requestIdleCallback", (fn: () => void) => setTimeout(fn, 300));
  const restored = vi.fn();
  void Promise.resolve(makePersister().restoreClient()).then(restored);
  await vi.advanceTimersByTimeAsync(1);
  expect(restored).toHaveBeenCalledWith(undefined);

  const client = { timestamp: 1, buster: "", clientState: { queries: [], mutations: [] } };
  vi.mocked(get).mockResolvedValueOnce(JSON.stringify(client));
  const later = vi.fn();
  void Promise.resolve(makePersister().restoreClient()).then(later);
  await vi.advanceTimersByTimeAsync(299);
  expect(later).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  expect(later).toHaveBeenCalledWith(client);
});

it("stops waiting for a deletion that gets no answer, and saves nothing after sign-out", async () => {
  vi.stubGlobal("indexedDB", { deleteDatabase: () => ({}) });
  const p = makePersister();
  stopSaving();
  void p.persistClient({ timestamp: 1, buster: "", clientState: { queries: [], mutations: [] } } as PersistedClient);
  await p.flush();
  expect(set).not.toHaveBeenCalled();
  const done = vi.fn();
  void deleteStorage().then(done);
  await vi.advanceTimersByTimeAsync(STORAGE_WAIT_MS);
  expect(done).toHaveBeenCalled();
});
