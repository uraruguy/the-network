import { expect, it, vi } from "vitest";
import { openSearch, registerSearch } from "./open-search";

it("asks the target mounted last, and falls back when it unmounts", () => {
  const palette = vi.fn();
  const home = vi.fn();
  registerSearch(palette);
  const leave = registerSearch(home);
  openSearch();
  leave();
  openSearch();
  expect([home.mock.calls.length, palette.mock.calls.length]).toEqual([1, 1]);
});
