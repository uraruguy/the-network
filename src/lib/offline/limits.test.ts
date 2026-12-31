import { NetworkFirst, type StrategyHandler } from "serwist";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CACHE_WAIT_MS, COPY_AFTER_MS, GIVE_UP_MS, limitCacheReads, limitCleanUp, limitPreload, PageFirst } from "./limits";

const never = <T>() => new Promise<T>(() => {});
const answer = new Response("page");

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("limitPreload", () => {
  it("lets the copy on the device take over when the network doesn't answer", async () => {
    const event = { preloadResponse: never<Response>() };
    limitPreload(event);
    const settled = vi.fn();
    void event.preloadResponse.then(settled);
    await vi.advanceTimersByTimeAsync(COPY_AFTER_MS - 1);
    expect(settled).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(settled).toHaveBeenCalledWith(undefined);
  });

  it("passes an answer or an error on", async () => {
    const event = { preloadResponse: Promise.resolve(answer) };
    limitPreload(event);
    expect(await event.preloadResponse).toBe(answer);
    const offline = { preloadResponse: Promise.reject(new TypeError("offline")) };
    limitPreload(offline);
    await expect(offline.preloadResponse).rejects.toThrow("offline");
  });
});

describe("limitCleanUp", () => {
  it("activates although deleting the old files takes for ever", async () => {
    const serwist = { handleActivate: (event: ExtendableEvent) => (event.waitUntil(never()), never()) };
    limitCleanUp(serwist);
    const waits: Promise<unknown>[] = [];
    void serwist.handleActivate({ waitUntil: (p: Promise<unknown>) => void waits.push(p) } as unknown as ExtendableEvent);
    expect(waits).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(COPY_AFTER_MS);
    await expect(waits[0]).resolves.toBeUndefined();
  });
});

describe("limitCacheReads", () => {
  it("counts a storage that doesn't answer as a miss, but only online", async () => {
    let online = true;
    const caches = { match: () => never<Response | undefined>() };
    limitCacheReads(caches, () => online);
    const read = caches.match();
    await vi.advanceTimersByTimeAsync(CACHE_WAIT_MS);
    await expect(read).resolves.toBeUndefined();
    online = false;
    const settled = vi.fn();
    void caches.match().then(settled);
    await vi.advanceTimersByTimeAsync(CACHE_WAIT_MS * 10);
    expect(settled).not.toHaveBeenCalled();
  });
});

describe("PageFirst", () => {
  const open = () => new PageFirst({ cacheName: "others" })._handle(new Request("https://app.test/people/1"), {} as StrategyHandler);

  it("fails after GIVE_UP_MS without an answer, which brings up the offline page", async () => {
    vi.spyOn(NetworkFirst.prototype, "_handle").mockReturnValue(never());
    const failed = expect(open()).rejects.toThrow("No answer in time");
    await vi.advanceTimersByTimeAsync(GIVE_UP_MS);
    await failed;
  });

  it("passes the answer on", async () => {
    vi.spyOn(NetworkFirst.prototype, "_handle").mockResolvedValue(answer);
    expect(await open()).toBe(answer);
  });
});
