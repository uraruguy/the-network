// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { LOADED_AT_LATEST_MS, useOnIdle } from "./idle";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

it.each(["arrived", "failed", "stalled"])("runs once, after what the page asked for has %s", async (end) => {
  vi.useFakeTimers();
  let answer!: (data: string) => void;
  let fail!: (e: Error) => void;
  const queryFn = () => new Promise<string>((resolve, reject) => ([answer, fail] = [resolve, reject]));
  const fn = vi.fn();
  const Later = () => (useOnIdle(fn), null);
  const Page = () => (useQuery({ queryKey: ["page"], queryFn, retry: false }), null);
  const root = createRoot(document.createElement("div"));
  act(() => root.render(createElement(QueryClientProvider, { client: new QueryClient() }, createElement(Later), createElement(Page))));
  const pass = async () => {
    for (let i = 0; i < 4; i++) await act(() => vi.advanceTimersByTimeAsync(2000));
  };
  await pass();
  expect(fn).not.toHaveBeenCalled();

  if (end === "stalled") await act(() => vi.advanceTimersByTimeAsync(LOADED_AT_LATEST_MS));
  else await act(async () => (end === "arrived" ? answer("people") : fail(new Error("offline"))));
  await pass();
  expect(fn).toHaveBeenCalledTimes(1);
  act(() => root.unmount());
  vi.useRealTimers();
});
