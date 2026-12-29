// @vitest-environment happy-dom
import { act, createElement, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { EditorUINoticeOverlay } from "./controls";

it("keeps a single host notice subscription through locale and license changes", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const host = document.createElement("div");
  const root = createRoot(host);
  const listeners = new Set<() => void>();
  let visible = true;
  const source = {
    read: vi.fn(async () => visible),
    subscribe: vi.fn((refresh: () => void) => {
      listeners.add(refresh);
      return () => { listeners.delete(refresh); };
    })
  };
  const render = (label: string) => act(async () => {
    root.render(createElement(StrictMode, null, createElement(EditorUINoticeOverlay, {
      source, label, linkTitle: "License", href: "/pricing", badgeClass: "badge"
    })));
  });
  try {
    await render("开发版");
    expect(host.querySelector("a.badge")?.textContent).toBe("开发版");
    expect(listeners.size).toBe(1);
    source.read.mockClear();
    source.subscribe.mockClear();
    await render("Development");
    expect(host.querySelector("a")?.textContent).toBe("Development");
    expect(source.subscribe).not.toHaveBeenCalled();
    expect(source.read).not.toHaveBeenCalled();
    visible = false;
    await act(async () => { for (const refresh of listeners) refresh(); });
    expect(source.read).toHaveBeenCalledOnce();
    expect(host.querySelector("a")).toBeNull();
  } finally {
    act(() => root.unmount());
    vi.unstubAllGlobals();
  }
  expect(listeners.size).toBe(0);
});
