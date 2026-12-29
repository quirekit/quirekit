// @vitest-environment happy-dom
import { expect, it, vi } from "vitest";
import { mountWorkspaceNotice } from "./notice";
import type { Board } from "../session";

it("shares one subscription across tools, follows renewal and disposes the board notice", async () => {
  let visible = true;
  let refresh = () => {};
  const stop = vi.fn();
  const source = {
    read: vi.fn(async () => visible),
    subscribe: vi.fn((next: () => void) => { refresh = next; return stop; })
  };
  const root = document.createElement("div");
  const lifetime = new AbortController();
  const registry = { addServices: new Map([["notice.one", source], ["notice.two", source]]) };
  mountWorkspaceNotice({ owner: document, root, lifetime, registry, t: (text: string) => text } as unknown as Board);
  await vi.waitFor(() => expect(root.querySelectorAll(".qk-board-notice")).toHaveLength(1));
  expect(source.subscribe).toHaveBeenCalledOnce();
  visible = false;
  refresh();
  await vi.waitFor(() => expect(root.childElementCount).toBe(0));
  visible = true;
  refresh();
  lifetime.abort();
  await Promise.resolve();
  expect(root.childElementCount).toBe(0);
  expect(stop).toHaveBeenCalledOnce();
});
