// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import {resolve} from "node:path";
import { act, createElement, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import type { ActivityEvent, ActivityPage, ActivityStore } from "@quirekit/edit-history";
import { EditorUIActivityTimeline } from "./timeline";

it("uses the native timeline, filters, translated choices and shared styles from the Vue surface", () => {
  const vue = readFileSync(resolve(import.meta.dirname, "../../../../editor-ui/src/vue/workspace/activity/timeline.vue"), "utf8");
  const react = readFileSync(resolve(import.meta.dirname, "./timeline.tsx"), "utf8");
  for (const pattern of [/\bqk-editor-activity__[\w-]+/g,/\bQuire[A-Z]\w+/g,/\beditorActivity(Changes|Choices|Filter|Format)\b/g]) {
    expect(new Set(react.match(pattern))).toEqual(new Set(vue.match(pattern)));
  }
});

/** @param sequence - Committed event number. @returns A text edit whose author identifies its visibility. */
function event(sequence: number): ActivityEvent {
  return {
    sequence, id: `event-${sequence}`, operationId: `op-${sequence}`, acceptedAt: "2026-12-01T09:00:00Z",
    actor: { id: "writer-" + sequence, trust: "local" }, source: "human", documentId: "doc", epoch: "epoch",
    kind: "text.edit", kindVersion: 1, facts: {}, retention: "full", formatVersion: 1
  };
}

it("changes viewer without revealing unfiltered pushes or results that arrive after a session ends", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  let receive!: (record: ActivityEvent) => void;
  let resolve!: (page: ActivityPage<ActivityEvent>) => void;
  const pending = new Promise<ActivityPage<ActivityEvent>>(done => { resolve = done; });
  const stop = vi.fn();
  const store: Pick<ActivityStore, "list" | "subscribe"> = {
    list: async ({viewer}) => viewer === "guest" ? pending : { items:[event(viewer ? 3 : 1)] },
    subscribe: vi.fn((id, after, notify) => { receive = notify; return stop; })
  };
  /** @param viewer - Active viewer, or the document's unrestricted local session. */
  async function render(viewer?: string) {
    await act(() => root.render(createElement(StrictMode, null, createElement(EditorUIActivityTimeline,
      { store, documentId:"doc", ...(viewer && {viewer}) }))));
  }
  try {
    await render();
    expect(host.textContent).toContain("writer-1");
    await act(() => receive(event(2)));
    expect(host.textContent).toContain("writer-2");
    await render("guest");
    expect(host.textContent).not.toContain("writer-");
    expect(stop).toHaveBeenCalledOnce();
    await render("reader");
    await act(() => { resolve({items:[event(4)]}); receive(event(5)); });
    expect(host.textContent).toContain("writer-3");
    expect(host.textContent).not.toMatch(/writer-[1245]/);
    expect(store.subscribe).toHaveBeenCalledOnce();
    await render();
  } finally {
    await act(() => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  }
  expect(stop).toHaveBeenCalledTimes(2);
});
