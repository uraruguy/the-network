import { NetworkFirst, type StrategyHandler } from "serwist";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CACHE_WAIT_MS, COPY_AFTER_MS, directPagesOnly, GIVE_UP_MS, giveUpInTime, limitCacheReads, limitCleanUp, limitPreload, PageFirst } from "./limits";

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
    limitPreload(event, COPY_AFTER_MS);
    const settled = vi.fn();
    void event.preloadResponse.then(settled);
    await vi.advanceTimersByTimeAsync(COPY_AFTER_MS - 1);
    expect(settled).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(settled).toHaveBeenCalledWith(undefined);
  });

  it("passes an answer or an error on", async () => {
    const event = { preloadResponse: Promise.resolve(answer) };
    limitPreload(event, COPY_AFTER_MS);
    expect(await event.preloadResponse).toBe(answer);
    const offline = { preloadResponse: Promise.reject(new TypeError("offline")) };
    limitPreload(offline, COPY_AFTER_MS);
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

describe("giveUpInTime", () => {
  type Param = Parameters<NonNullable<typeof giveUpInTime.requestWillFetch>>[0] & Parameters<NonNullable<typeof giveUpInTime.fetchDidSucceed>>[0];
  const start = async (init?: RequestInit) => {
    const param = { request: new Request("https://app.test/people/1", init), response: answer, state: {} } as unknown as Param;
    await giveUpInTime.handlerWillStart!(param);
    return { param, signal: (await giveUpInTime.requestWillFetch!(param)).signal };
  };

  it("ends a request without an answer, so the next one for the same page isn't held up", async () => {
    const { signal } = await start();
    await vi.advanceTimersByTimeAsync(GIVE_UP_MS - 1);
    expect(signal.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(signal.reason).toMatchObject({ name: "TimeoutError" });
  });

  it("lets an answer that has begun take its time, unless the page is gone", async () => {
    const page = new AbortController();
    const { param, signal } = await start({ signal: page.signal });
    expect(await giveUpInTime.fetchDidSucceed!(param)).toBe(answer);
    await vi.advanceTimersByTimeAsync(GIVE_UP_MS * 2);
    expect(signal.aborted).toBe(false);
    page.abort();
    expect(signal.aborted).toBe(true);
  });
});

describe("PageFirst", () => {
  it("keeps the worker alive for an answer that comes after the copy", () => {
    const coming = never<Response>();
    vi.spyOn(NetworkFirst.prototype, "_getNetworkPromise").mockReturnValue(coming);
    const waitUntil = vi.fn();
    void new PageFirst("others")._getNetworkPromise({ request: new Request("https://app.test/people/1"), logs: [], handler: { waitUntil } as unknown as StrategyHandler });
    expect(waitUntil).toHaveBeenCalledWith(coming);
  });
});

describe("directPagesOnly", () => {
  it("doesn't take a kept redirect to the sign-in page for the page", async () => {
    type Read = Parameters<NonNullable<typeof directPagesOnly.cachedResponseWillBeUsed>>[0];
    const read = (cachedResponse?: Response) => directPagesOnly.cachedResponseWillBeUsed!({ cachedResponse } as Read);
    const signIn = Object.defineProperty(new Response("sign in"), "redirected", { value: true });
    expect(await read(answer)).toBe(answer);
    expect(await read(signIn)).toBeNull();
    expect(await read(Response.redirect("https://app.test/login"))).toBeNull();
    expect(await read()).toBeNull();
  });
});
