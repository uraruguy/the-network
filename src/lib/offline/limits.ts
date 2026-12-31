import { NetworkFirst, type SerwistPlugin } from "serwist";
import { directResponsesOnly, isPrecacheable } from "./precache";

/** How long the service worker lets an opening page wait for the network while this device has a copy of it. */
export const COPY_AFTER_MS = 2000;
/** How long it waits without a copy, before the offline page with its "Try again". */
export const GIVE_UP_MS = 15_000;
/** How long Cache Storage may take before the network is asked instead. */
export const CACHE_WAIT_MS = 4000;

/** `promise`, or undefined once it has taken `ms`. */
export const within = <T>(promise: Promise<T>, ms: number): Promise<T | undefined> => Promise.race([promise, new Promise<undefined>((resolve) => setTimeout(resolve, ms))]);

/**
 * Serwist goes on only once the preloaded answer is there: on a connection that is up but passes
 * nothing, never.
 */
export function limitPreload(event: Pick<FetchEvent, "preloadResponse">, ms: number) {
  Object.defineProperty(event, "preloadResponse", { value: within(event.preloadResponse, ms) });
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

/**
 * A storage that is stuck never answers. Offline there's nothing else to ask. For the prototype: Safari
 * may drop the `caches` object itself between two uses, and what was set on it.
 */
export function limitCacheReads(proto: Pick<CacheStorage, "match">, isOnline = () => navigator.onLine) {
  const { match } = proto;
  proto.match = function (this: CacheStorage, ...args) {
    const read = match.apply(this, args);
    return isOnline() ? within(read, CACHE_WAIT_MS) : read;
  };
}

/**
 * Only a page's own answer counts as its copy. With a lapsed session it redirects to /login, and that kept
 * redirect would stand in for the page after COPY_AFTER_MS although the owner has signed in again since.
 */
export const directPagesOnly: SerwistPlugin = {
  ...directResponsesOnly,
  cachedResponseWillBeUsed: async ({ cachedResponse }) => (cachedResponse && isPrecacheable(cachedResponse) ? cachedResponse : null),
};

type GiveUp = { giveUp?: AbortController; timer?: ReturnType<typeof setTimeout> };

/**
 * Ends a request without an answer after GIVE_UP_MS; a page then becomes the offline page (the fallback
 * for a failed one). It has to end: one left open holds up the next for the same page, "Try again".
 * An answer that has begun may take its time.
 */
export const giveUpInTime: SerwistPlugin = {
  handlerWillStart: async ({ state }) => {
    const giveUp = new AbortController();
    Object.assign(state as GiveUp, { giveUp, timer: setTimeout(() => giveUp.abort(new DOMException("No answer in time", "TimeoutError")), GIVE_UP_MS) });
  },
  requestWillFetch: async ({ request, state }) => {
    const giveUp = (state as GiveUp).giveUp!;
    request.signal.addEventListener("abort", () => giveUp.abort(request.signal.reason));
    return new Request(request, { signal: giveUp.signal });
  },
  fetchDidSucceed: async ({ response, state }) => {
    clearTimeout((state as GiveUp).timer);
    return response;
  },
};

/** Pages outside the precache: the network, and after COPY_AFTER_MS the copy if there is one. */
export class PageFirst extends NetworkFirst {
  constructor(cacheName: string, plugins: SerwistPlugin[] = []) {
    super({ cacheName, networkTimeoutSeconds: COPY_AFTER_MS / 1000, plugins: [giveUpInTime, directPagesOnly, ...plugins] });
  }

  /** The browser may stop the worker once the copy is shown: the answer still on its way must be able to renew it. */
  _getNetworkPromise(options: Parameters<NetworkFirst["_getNetworkPromise"]>[0]) {
    const answer = super._getNetworkPromise(options);
    void options.handler.waitUntil(answer);
    return answer;
  }
}
