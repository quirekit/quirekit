// @vitest-environment happy-dom
import { StrictMode, act, createElement, createRef } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { mountains, bamboo, mountInkWash } from "@quirekit/inkwash";
import { InkWash, type InkWashHandle } from "./index";

vi.mock("@quirekit/inkwash", async original => ({
  ...await original<typeof import("@quirekit/inkwash")>(),
  mountInkWash: vi.fn()
}));

afterEach(() => { vi.unstubAllGlobals(); });

it("owns a direct canvas, renews released contexts and keeps the camera on style changes", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const host = document.createElement("div");
  const root = createRoot(host);
  const ref = createRef<InkWashHandle>();
  const released = new Set<HTMLCanvasElement>();
  const move = vi.fn();
  const mount = vi.mocked(mountInkWash);
  mount.mockImplementation(canvas => {
    expect(released.has(canvas)).toBe(false);
    return { destroy: () => { released.add(canvas); }, setView: move, setPalette: vi.fn(),
      getView: () => ({angle:0, eye:0, travel:0}) };
  });
  try {
    await act(async () => root.render(createElement(StrictMode, null, createElement(InkWash, {ref, scene:mountains}))));
    const first = host.querySelector<HTMLCanvasElement>(":scope > canvas.ink-wash")!;
    expect(first).toBeInstanceOf(HTMLCanvasElement);
    expect(first.getAttribute("aria-hidden")).toBe("true");
    expect(mount.mock.lastCall?.[0]).toBe(first);
    await act(async () => root.render(createElement(StrictMode, null, createElement(InkWash, {ref, scene:mountains, className:"paper"}))));
    expect(host.firstElementChild).toBe(first);
    expect(first.classList.contains("paper")).toBe(true);
    ref.current?.setView({ angle: 1 });
    expect(move).toHaveBeenCalledWith({ angle: 1 });
    await act(async () => root.render(createElement(StrictMode, null, createElement(InkWash, {ref, scene:bamboo}))));
    expect(released.has(first)).toBe(true);
    const second = mount.mock.lastCall![0];
    expect(second).toBe(host.firstElementChild);
    await act(async () => mount.mock.lastCall![2]());
    expect(released.has(second)).toBe(true);
    expect(mount.mock.lastCall![0]).toBe(host.firstElementChild);
    expect(host.childElementCount).toBe(1);
  } finally {
    await act(async () => root.unmount());
  }
  expect(released.size).toBe(mount.mock.calls.length);
});
