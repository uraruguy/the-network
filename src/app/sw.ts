/// <reference lib="esnext" />
/// <reference lib="webworker" />
import { defaultCache, PAGES_CACHE_NAME } from "@serwist/next/worker";
import type { PrecacheEntry, RuntimeCaching, SerwistGlobalConfig } from "serwist";
import { CacheFirst, CacheableResponsePlugin, ExpirationPlugin, NetworkOnly, Serwist, StaleWhileRevalidate } from "serwist";
import { COPY_AFTER_MS, GIVE_UP_MS, giveUpInTime, limitCacheReads, limitCleanUp, limitPreload, PageFirst } from "@/lib/offline/limits";
import { directResponsesOnly } from "@/lib/offline/precache";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}
declare const self: ServiceWorkerGlobalScope;

/**
 * Same-origin paths that must always hit the network and never land in Cache Storage:
 * private API data (the offline copy lives in the TanStack Query cache, which sign-out wipes),
 * auth callbacks, OAuth, signed e-mail links and the sign-in pages (per-request CSP nonces).
 */
const NETWORK_ONLY_PREFIXES = ["/api/", "/auth/", "/oauth/", "/r/"];
const isSignIn = (pathname: string) => pathname === "/login" || pathname.startsWith("/login/");
const isNetworkOnlyPath = (pathname: string) => NETWORK_ONLY_PREFIXES.some((p) => pathname.startsWith(p)) || isSignIn(pathname);

const MAP_TILES_ORIGIN = "https://tiles.openfreemap.org";
const DAY = 24 * 60 * 60;

const pageFirst = (cacheName: string) => new PageFirst(cacheName, [new ExpirationPlugin({ maxEntries: 32, maxAgeSeconds: DAY })]);

/** Our rules run first; Serwist's Next.js defaults (static assets, pages) handle the rest. */
const runtimeCaching: RuntimeCaching[] = [
  // The sign-in page is never stored: without an answer the offline page with its "Try again".
  { matcher: ({ request, url, sameOrigin }) => sameOrigin && request.mode === "navigate" && isSignIn(url.pathname), handler: new NetworkOnly({ plugins: [giveUpInTime] }) },
  // Only leads to Today (src/app/page.tsx), also offline.
  { matcher: ({ request, url, sameOrigin }) => sameOrigin && request.mode === "navigate" && url.pathname === "/", handler: async () => Response.redirect("/today") },
  {
    matcher: ({ url, sameOrigin }) => sameOrigin && isNetworkOnlyPath(url.pathname),
    handler: new NetworkOnly(),
  },
  {
    // Supabase Auth (tokens, user) — never cached.
    matcher: ({ url }) => url.hostname === "supabase.co" || url.hostname.endsWith(".supabase.co"),
    handler: new NetworkOnly(),
  },
  {
    // Map tiles, glyphs and sprites: versioned, immutable URLs → cache first, keep a month.
    matcher: ({ url }) => url.origin === MAP_TILES_ORIGIN && /\.(?:pbf|mvt|png|webp|json)$/i.test(url.pathname),
    handler: new CacheFirst({
      cacheName: "map-tiles",
      plugins: [
        new CacheableResponsePlugin({ statuses: [200] }),
        new ExpirationPlugin({ maxEntries: 3000, maxAgeSeconds: 30 * DAY, maxAgeFrom: "last-used" }),
      ],
    }),
  },
  {
    // Style + TileJSON documents point at the current tile version: refresh in the background.
    matcher: ({ url }) => url.origin === MAP_TILES_ORIGIN,
    handler: new StaleWhileRevalidate({
      cacheName: "map-styles",
      plugins: [new CacheableResponsePlugin({ statuses: [200] }), new ExpirationPlugin({ maxEntries: 20, maxAgeSeconds: 30 * DAY })],
    }),
  },
  {
    // MapLibre's worker is emitted as a hashed .mjs asset outside the precache manifest.
    matcher: ({ url, sameOrigin }) => sameOrigin && /^\/_next\/static\/media\/maplibre-gl-worker\..+\.mjs$/.test(url.pathname),
    handler: new CacheFirst({
      cacheName: "map-worker",
      plugins: [new CacheableResponsePlugin({ statuses: [200] }), new ExpirationPlugin({ maxEntries: 4 })],
    }),
  },
  // Serwist's own rules for pages, which wait without a limit: documents that aren't precached (a person, a note), and what the router loads on a tap.
  // Also the document SerwistProvider asks for (a message) when the address changes without a page load.
  { matcher: ({ request, event, sameOrigin }) => sameOrigin && (request.mode === "navigate" || event.type === "message"), handler: pageFirst("others") },
  { matcher: ({ request, sameOrigin }) => sameOrigin && request.headers.get("RSC") === "1" && request.headers.get("Next-Router-Prefetch") === "1", handler: pageFirst(PAGES_CACHE_NAME.rscPrefetch) },
  { matcher: ({ request, sameOrigin }) => sameOrigin && request.headers.get("RSC") === "1", handler: pageFirst(PAGES_CACHE_NAME.rsc) },
  ...defaultCache,
];

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  // Signed out, app pages redirect to /login: fail the install rather than cache the sign-in page.
  precacheOptions: { plugins: [directResponsesOnly] },
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching,
  fallbacks: {
    entries: [
      {
        url: "/~offline",
        matcher({ request }) {
          return request.destination === "document";
        },
      },
    ],
  },
});

// An opening page never waits for good: not for the network, the storage or a worker that is taking over.
self.addEventListener("fetch", (event) => {
  if (event.request.mode !== "navigate") return;
  const url = new URL(event.request.url);
  url.hash = "";
  // Links that work only once (/auth, /r) and downloads take as long as they need.
  if (serwist.getPrecacheKeyForUrl(url.href)) limitPreload(event, COPY_AFTER_MS);
  else if (!isNetworkOnlyPath(url.pathname) || isSignIn(url.pathname)) limitPreload(event, GIVE_UP_MS);
});
limitCacheReads(CacheStorage.prototype);
limitCleanUp(serwist);

serwist.addEventListeners();
