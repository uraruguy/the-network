// @vitest-environment happy-dom
import { QueryClient } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import { clearSupabaseCookies, SERVER_WAIT_MS, signOutEverywhere } from "./signout";

const signOut = vi.fn();
vi.mock("@/lib/supabase/client", () => ({ supabaseBrowser: () => ({ auth: { signOut } }) }));

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("deletes every Supabase auth cookie and keeps the others", () => {
  for (const c of ["sb-abc-auth-token.0=x", "sb-abc-auth-token.1=y", "sb-abc-auth-token-code-verifier=z", "theme=dark"]) document.cookie = `${c}; Path=/`;
  clearSupabaseCookies();
  expect(document.cookie).toBe("theme=dark");
});

const never = () => new Promise<never>(() => {});

it.each([
  ["confirms", async () => ({ error: null }), 0, "/login"],
  ["can't be reached", async () => ({ error: new Error("Failed to fetch") }), 0, "/login?error=signout"],
  ["doesn't answer", never, SERVER_WAIT_MS, "/login?error=signout"],
])("clears this device and leaves when the server %s", async (_, answer, wait, target) => {
  vi.useFakeTimers();
  signOut.mockImplementation(answer);
  vi.stubGlobal("fetch", vi.fn(wait ? never : async () => new Response()));
  vi.stubGlobal("indexedDB", { open: () => ({}), deleteDatabase: () => ({}) });
  const deleted = vi.fn(async () => true);
  vi.stubGlobal("caches", { keys: async () => ["others", "serwist-precache-v2"], delete: deleted });
  const replace = vi.spyOn(window.location, "replace").mockImplementation(() => {});
  document.cookie = "sb-abc-auth-token=x; Path=/";
  const qc = new QueryClient();
  qc.setQueryData(["people"], ["Ana"]);

  const done = signOutEverywhere(qc);
  await vi.advanceTimersByTimeAsync(wait + 5000);
  await done;
  expect(replace).toHaveBeenCalledExactlyOnceWith(target);
  expect(qc.getQueryData(["people"])).toBeUndefined();
  expect(document.cookie).not.toContain("sb-");
  expect(deleted.mock.calls).toEqual([["others"]]);

  document.cookie = "sb-abc-auth-token=late; Path=/";
  window.dispatchEvent(new Event("pagehide"));
  expect(document.cookie).not.toContain("sb-");
});
