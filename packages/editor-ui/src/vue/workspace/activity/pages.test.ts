// @vitest-environment happy-dom
import type { ActivityEvent, ActivityFilter, ActivityPage } from "@quirekit/edit-history";
import { afterEach, expect, it, vi } from "vitest";
import { createApp, nextTick, shallowRef, type App } from "vue";
import { useActivityPages } from "./pages";
import { editorActivitySource } from "../../../activity/pages";
import type { EditorUIActivitySource } from "../../../activity/types";

let app: App | undefined;
afterEach(() => {
  app?.unmount();
  app = undefined;
  vi.useRealTimers();
});

/** @param sequence - Order in the current document. @returns A confirmed text edit. */
function event(sequence: number): ActivityEvent {
  return {
    sequence, id: `event-${sequence}`, operationId: `op-${sequence}`, acceptedAt: "2026-12-01T09:00:00Z",
    actor: { id: "writer", trust: "local" }, source: "human", documentId: "doc", epoch: "epoch",
    kind: "text.edit", kindVersion: 1, facts: {}, retention: "full", formatVersion: 1
  };
}

/** @param initial - Document-bound adapter. @returns Active query controls with a real Vue lifecycle. */
function mount(initial: EditorUIActivitySource) {
  const source = shallowRef(initial);
  const filter = shallowRef<ActivityFilter>({ system: true });
  let pages!: ReturnType<typeof useActivityPages>;
  app = createApp({ setup() {
    pages = useActivityPages(source, filter);
    return () => null;
  } });
  app.mount(document.createElement("div"));
  return { ...pages, source, filter };
}

it("discards a late page when a viewer changes and filters live activity without duplicate delivery", async () => {
  const stop = vi.fn();
  let resolve!: (page: ActivityPage<ActivityEvent>) => void;
  const late = new Promise<ActivityPage<ActivityEvent>>(done => { resolve = done; });
  let receive!: (record: ActivityEvent) => void;
  const panel = mount({
    list: async query => query.cursor ? late : { items: [event(3)], cursor: "older" },
    subscribe: (after, notify) => {
      expect(after).toBe(3);
      receive = notify;
      return stop;
    }
  });
  await nextTick();
  receive(event(3));
  receive(event(4));
  expect(panel.events.value.map(record => record.sequence)).toEqual([4, 3]);
  const next = panel.load(false);
  panel.source.value = { list: async () => ({ items: [] }) };
  await nextTick();
  resolve({ items: [event(2)] });
  await next;
  receive(event(5));
  expect(stop).toHaveBeenCalledTimes(1);
  expect(panel.events.value).toEqual([]);
  expect(panel.actors.value.size).toBe(0);
  expect(panel.cursor.value).toBeUndefined();
});

it("uses the same actor, kind, system and period constraints for pushes and list queries", async () => {
  const stop = vi.fn();
  let receive!: (record: ActivityEvent) => void;
  const list = vi.fn(async () => ({ items: [] }));
  const panel = mount({ list, subscribe: (_, notify) => { receive = notify; return stop; } });
  await nextTick();
  panel.filter.value = { actors: ["writer"], kinds: ["text"], system: false, since: "2026-12-01T00:00:00Z" };
  await nextTick();
  await nextTick();
  expect(list).toHaveBeenLastCalledWith({ limit: 50, filter: panel.filter.value });
  receive({ ...event(1), acceptedAt: "2026-11-11T00:00:00Z" });
  receive({ ...event(2), actor: { id: "other", trust: "local" } });
  receive({ ...event(3), kind: "comment.add" });
  receive(event(4));
  expect(panel.events.value).toEqual([event(4)]);
  app!.unmount();
  app = undefined;
  expect(stop).toHaveBeenCalledTimes(2);
});

it("preserves the page cursor across polls and stops polling on unmount", async () => {
  vi.useFakeTimers();
  const list = vi.fn<EditorUIActivitySource["list"]>()
    .mockResolvedValueOnce({ items: [event(2)], cursor: "next" })
    .mockResolvedValueOnce({ items: [event(3), event(2)] })
    .mockResolvedValueOnce({ items: [event(1)] });
  const panel = mount({ list, refreshMs: 500 });
  await vi.advanceTimersByTimeAsync(550);
  await panel.load(false);
  expect(list).toHaveBeenLastCalledWith(expect.objectContaining({ cursor: "next" }));
  expect(panel.events.value.map(record => record.sequence)).toEqual([3, 2, 1]);
  app!.unmount();
  app = undefined;
  await vi.advanceTimersByTimeAsync(1000);
  expect(list).toHaveBeenCalledTimes(3);
});

it("preserves viewer redaction and never accepts a raw room event in its place", async () => {
  const subscribe = vi.fn(() => () => {});
  const list = vi.fn(async () => ({ items: [event(2), {...event(3), documentId:"other"}] }));
  const source = editorActivitySource({ list, subscribe }, "doc", "reviewer");
  const panel = mount(source);
  await vi.waitFor(() => expect(panel.loading.value).toBe(false));
  expect(list).toHaveBeenCalledWith(expect.objectContaining({ documentId:"doc", viewer:"reviewer" }));
  expect(subscribe).not.toHaveBeenCalled();
  expect(panel.events.value).toEqual([event(2)]);
});
