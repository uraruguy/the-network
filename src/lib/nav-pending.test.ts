// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { beforeEach, describe, expect, it } from "vitest";
import { navigationArrived, navigationStarted, usePendingPathname } from "./nav-pending";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLElement;
const Probe = () => usePendingPathname() ?? "nothing";
const shown = () => host.textContent;
const start = (...args: Parameters<typeof navigationStarted>) => act(async () => navigationStarted(...args));
const arrive = (...args: Parameters<typeof navigationArrived>) => act(async () => navigationArrived(...args));

beforeEach(async () => {
  window.history.replaceState(null, "", "/people?q=ana");
  await start("/people?q=ana", "push");
  await act(async () => createRoot((host = document.createElement("div"))).render(createElement(Probe)));
});

describe("pending navigation", () => {
  it("shows the page being opened until it arrives", async () => {
    await start("/to-meet", "push");
    expect(shown()).toBe("/to-meet");
    await arrive("/to-meet", "");
    expect(shown()).toBe("nothing");
  });

  it("ends wherever a redirect leads", async () => {
    await start("/people/gone", "push");
    await arrive("/today", "");
    expect(shown()).toBe("nothing");
  });

  it("isn't ended by the page being left catching up with its URL", async () => {
    await start("/people/1", "push");
    await arrive("/people", "q=ana");
    expect(shown()).toBe("/people/1");
  });

  it("ends when a filter changed on the page being left cancels it", async () => {
    await start("/people/1", "push");
    await arrive("/people", "q=anab");
    expect(shown()).toBe("nothing");
  });

  it("ends on the same page with the new query", async () => {
    await start("/people?tag=a%20b", "push");
    await arrive("/people", "tag=a+b");
    expect(shown()).toBe("nothing");
  });

  it("is dropped by going back, and by tapping the page you're on", async () => {
    await start("/to-meet", "push");
    await start("/people", "traverse");
    expect(shown()).toBe("nothing");
    await start("/to-meet", "push");
    await start("/people?q=ana", "push");
    expect(shown()).toBe("nothing");
  });

  it("is over when the browser brings the page back", async () => {
    await start("/to-meet", "push");
    await act(async () => window.dispatchEvent(Object.assign(new Event("pageshow"), { persisted: true })));
    expect(shown()).toBe("nothing");
  });

  it("waits for a place on another page, not for one on this page", async () => {
    await start("/people?q=ana#top", "push");
    expect(shown()).toBe("nothing");
    await start("/settings/connections#email", "push");
    expect(shown()).toBe("/settings/connections");
  });

  it("marks what was tapped, one thing at a time", async () => {
    document.body.innerHTML = '<a id="a"><b>A</b></a><button id="b">B</button>';
    const tap = (el: Element, url: string) =>
      act(async () => {
        const event = new MouseEvent("click", { bubbles: true });
        el.dispatchEvent(event);
        // happy-dom has no `window.event`.
        Object.defineProperty(window, "event", { value: event, configurable: true });
        navigationStarted(url, "push");
      });
    const marked = () => [...document.querySelectorAll("[data-nav-pending]")].map((e) => e.id);
    await tap(document.querySelector("b")!, "/people/1");
    expect(marked()).toEqual(["a"]);
    await tap(document.getElementById("b")!, "/to-meet");
    expect(marked()).toEqual(["b"]);
    await arrive("/to-meet", "");
    expect(marked()).toEqual([]);
  });
});
