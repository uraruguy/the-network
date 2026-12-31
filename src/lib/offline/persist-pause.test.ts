// @vitest-environment happy-dom
import type { PersistedClient } from "@tanstack/react-query-persist-client";
import { set } from "idb-keyval";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { makePersister, PERSIST_MAX_WAIT_MS, PERSIST_PAUSE_MS } from "./queryClient";

vi.mock("idb-keyval", () => ({ createStore: () => vi.fn(), get: vi.fn(), set: vi.fn(async () => {}), del: vi.fn(async () => {}) }));

const snapshot = (n: number, mutations: unknown[] = []) => ({ timestamp: n, buster: "", clientState: { queries: [], mutations } }) as unknown as PersistedClient;
const key = () => window.dispatchEvent(new Event("keydown"));

beforeEach(() => {
  vi.useFakeTimers();
  vi.mocked(set).mockClear();
});
afterEach(() => vi.useRealTimers());

it("writes the cache once typing pauses", async () => {
  key();
  void makePersister().persistClient(snapshot(1));
  await vi.advanceTimersByTimeAsync(PERSIST_PAUSE_MS - 100);
  key();
  await vi.advanceTimersByTimeAsync(PERSIST_PAUSE_MS - 100);
  expect(set).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(300);
  expect(set).toHaveBeenCalledTimes(1);
});

it("writes during constant typing too, within PERSIST_MAX_WAIT_MS", async () => {
  key();
  void makePersister().persistClient(snapshot(1));
  for (let t = 0; t <= PERSIST_MAX_WAIT_MS + 200; t += 200) {
    key();
    await vi.advanceTimersByTimeAsync(200);
  }
  expect(set).toHaveBeenCalledTimes(1);
});

it("an unsent change is written without waiting for a pause, also when it arrives during one", async () => {
  const p = makePersister();
  key();
  void p.persistClient(snapshot(1));
  await vi.advanceTimersByTimeAsync(50);
  void p.persistClient(snapshot(2, [{ state: { status: "pending", isPaused: true } }]));
  await vi.advanceTimersByTimeAsync(50);
  expect(set).toHaveBeenCalledTimes(1);
});

it("a flush (the page is going away) never waits", async () => {
  const p = makePersister();
  key();
  void p.persistClient(snapshot(1));
  await p.flush();
  expect(set).toHaveBeenCalledTimes(1);
});
