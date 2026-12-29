// @vitest-environment happy-dom
import { act, createElement as h, createRef, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useEditorSurface } from "./mount";
import { useEditorTask } from "./task";
import type { EditorInstance, EditorMount, EditorSurfaceProps } from "./types";

/** @returns A promise whose settlement is controlled by the test. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

const host = document.createElement("div");
let root: ReturnType<typeof createRoot>;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  vi.unstubAllGlobals();
});

it("does not publish a late mount under StrictMode and releases each document once", async () => {
  const pending = deferred<EditorInstance>();
  const old = { destroy: vi.fn() }, live = { destroy: vi.fn() }, ready = vi.fn();
  const ref = createRef<EditorInstance>();
  const mount = vi.fn((scope: EditorMount<EditorSurfaceProps<string, EditorInstance>>) =>
    scope.current().document === "old" ? pending.promise : live);
  /** @param props - Document identity. @returns The product's isolated mount point. */
  function Surface(props: EditorSurfaceProps<string, EditorInstance>) {
    const surface = useEditorSurface(props, ref, mount);
    return h("div", { ref: surface.host });
  }
  await act(async () => root.render(h(StrictMode, null, h(Surface, { document: "old", onReady: ready }))));
  expect(mount).toHaveBeenCalledTimes(1);
  const first = mount.mock.calls[0]![0];
  await act(async () => root.render(h(StrictMode, null, h(Surface, { document: "live", onReady: ready }))));
  expect(first.signal.aborted).toBe(true);
  expect(host.contains(first.container)).toBe(false);
  await act(async () => pending.resolve(old));
  expect(old.destroy).toHaveBeenCalledOnce();
  expect(ready.mock.calls).toEqual([[live]]);
  expect(ref.current).toBe(live);
  await act(async () => root.render(null));
  expect(ref.current).toBeNull();
  expect(live.destroy).toHaveBeenCalledOnce();
});

it("keeps current callbacks and ignores obsolete command failures", async () => {
  const instance = { destroy: vi.fn() }, before = vi.fn(), after = vi.fn();
  const rejection = deferred<void>();
  let run!: ReturnType<typeof useEditorSurface>["run"];
  const mount = vi.fn(() => instance);
  /** @param props - Host callbacks. @returns A stable session under re-renders. */
  function Surface(props: EditorSurfaceProps<number, EditorInstance>) {
    const surface = useEditorSurface(props, null, mount);
    run = surface.run;
    return h("div", { ref: surface.host });
  }
  await act(async () => root.render(h(Surface, { document: 1, onError: before })));
  await act(async () => root.render(h(Surface, { document: 1, readOnly: true, onError: after })));
  await act(async () => run(() => { throw new Error("active"); }));
  expect(mount).toHaveBeenCalledOnce();
  expect(after).toHaveBeenCalledOnce();
  await act(async () => run(() => rejection.promise));
  await act(async () => root.render(null));
  await act(async () => rejection.reject(new Error("obsolete")));
  expect(before).not.toHaveBeenCalled();
  expect(after).toHaveBeenCalledOnce();
});

it("reports active engine failures once and ignores callbacks from a released document", async () => {
  const onError = vi.fn();
  const events: ((reason: unknown) => void)[] = [];
  /** @param props - Document identity and current error listener. @returns Mounted status. */
  function Surface(props: EditorSurfaceProps<number, EditorInstance>) {
    const { host, error } = useEditorSurface(props, null, (_scope, report) => {
      events.push(report);
      return { destroy: vi.fn() };
    });
    return h("section", null, h("div", { ref: host }), error?.message);
  }
  await act(async () => root.render(h(Surface, { document: 1, onError })));
  await act(async () => events[0]!("first failure"));
  expect(host.textContent).toBe("first failure");
  await act(async () => root.render(h(Surface, { document: 2, onError })));
  await act(async () => events[0]!("stale failure"));
  expect(host.textContent).toBe("");
  await act(async () => events[1]!(new Error("new failure")));
  expect(host.textContent).toBe("new failure");
  expect(onError).toHaveBeenCalledTimes(2);
});

it("serializes submissions per target and aborts outstanding saves on replacement", async () => {
  let run!: ReturnType<typeof useEditorTask>["run"];
  const wait = deferred<void>(), submit = vi.fn((_signal: AbortSignal) => wait.promise);
  /** @param props - Mapped target. @returns No visible controls for this hook test. */
  function Task({ id }: { id: number }) { run = useEditorTask(id).run; return null; }
  await act(async () => root.render(h(Task, { id: 1 })));
  await act(async () => { void run(submit); void run(submit); });
  expect(submit).toHaveBeenCalledOnce();
  await act(async () => root.render(h(Task, { id: 2 })));
  expect(submit.mock.calls[0]![0].aborted).toBe(true);
  await act(async () => { void run(submit); wait.resolve(); });
  expect(submit).toHaveBeenCalledTimes(2);
});
