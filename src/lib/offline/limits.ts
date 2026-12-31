import { NetworkFirst, type StrategyHandler } from "serwist";

/** How long the service worker lets an opening page wait for the network while this device has a copy of it. */
export const COPY_AFTER_MS = 2000;
/** How long it waits without a copy, before the offline page with its "Try again". */
export const GIVE_UP_MS = 15_000;
/** How long Cache Storage may take before the network is asked instead. */
export const CACHE_WAIT_MS = 4000;

/** `promise`, or undefined once it has taken `ms`. */
export const within = <T>(promise: Promise<T>, ms: number): Promise<T | undefined> => Promise.race([promise, new Promise<undefined>((resolve) => setTimeout(resolve, ms))]);

/**
 * Serwist looks at its precached copy of a page only once the preloaded answer is there: on a
 * connection that is up but passes nothing, never.
 */
export function limitPreload(event: Pick<FetchEvent, "preloadResponse">) {
  Object.defineProperty(event, "preloadResponse", { value: within(event.preloadResponse, COPY_AFTER_MS) });
}

/** Pages wait until a new worker has activated, but not for as long as it takes to delete the old version's files. */
export function limitCleanUp(serwist: { handleActivate: (event: ExtendableEvent) => Promise<unknown> }) {
  const cleanUp = serwist.handleActivate;
  serwist.handleActivate = (event) => {
    const done = cleanUp({ waitUntil: () => {} } as unknown as ExtendableEvent);
    event.waitUntil(within(done, COPY_AFTER_MS));
    return done;
  };
}

/** A storage that is stuck never answers. Offline there's nothing else to ask. */
export function limitCacheReads(caches: Pick<CacheStorage, "match">, isOnline = () => navigator.onLine) {
  const match = caches.match.bind(caches);
  caches.match = (...args) => (isOnline() ? within(match(...args), CACHE_WAIT_MS) : match(...args));
}

/** Pages outside the precache: the copy after COPY_AFTER_MS, and without one the offline page (the fallback for a failed page) after GIVE_UP_MS. */
export class PageFirst extends NetworkFirst {
  async _handle(request: Request, handler: StrategyHandler): Promise<Response> {
    const response = await within(super._handle(request, handler), GIVE_UP_MS);
    if (!response) throw new Error("No answer in time");
    return response;
  }
}
