// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from "vitest";
import { mountQuireDialogTask } from "./task";

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

/** @returns A document with a manually advanced opening frame. */
function setup() {
  const controller = new AbortController();
  const release = vi.fn();
  const options = { release, ownerDocument: document, signal: controller.signal };
  let callback: FrameRequestCallback | undefined;
  vi.spyOn(window, "requestAnimationFrame").mockImplementation(cb => { callback = cb; return 1; });
  const adapter = { mount: vi.fn((_host: HTMLElement) => {}), unmount: vi.fn() };
  return { controller, options, adapter, frame: () => callback?.(0) };
}

it("mounts only after the opening gesture and disposes the host once", async () => {
  const { controller, options, adapter, frame } = setup();
  const task = mountQuireDialogTask(options, async () => adapter);
  await Promise.resolve();
  expect(adapter.mount).not.toHaveBeenCalled();
  frame();
  const host = adapter.mount.mock.calls[0]![0];
  expect(host.parentNode).toBe(document.body);
  controller.abort();
  task.close();
  expect(host.isConnected).toBe(false);
  expect(adapter.unmount).toHaveBeenCalledOnce();
  expect(options.release).toHaveBeenCalledOnce();
});

it.each(["before", "loading", "frame"])("ignores an obsolete task during %s", async stage => {
  const { controller, options, adapter, frame } = setup();
  if (stage === "before") controller.abort();
  const load = vi.fn(async () => adapter);
  const task = mountQuireDialogTask(options, load);
  if (stage === "frame") await Promise.resolve();
  task.close();
  await Promise.resolve();
  frame();
  expect(load).toHaveBeenCalledTimes(stage === "before" ? 0 : 1);
  expect(adapter.mount).not.toHaveBeenCalled();
  expect(options.release).toHaveBeenCalledOnce();
});

it.each(["sync", "async", "mount"])("releases the mapped target after %s failure", async stage => {
  const { options, adapter, frame } = setup();
  const failure = new Error(stage);
  const report = vi.fn();
  vi.stubGlobal("reportError", report);
  adapter.mount.mockImplementation(() => { throw failure; });
  const task = mountQuireDialogTask(options, () => {
    if (stage === "sync") throw failure;
    return stage === "async" ? Promise.reject(failure) : Promise.resolve(adapter);
  });
  await Promise.resolve();
  await Promise.resolve();
  frame();
  expect(options.release).toHaveBeenCalledOnce();
  expect(adapter.unmount).toHaveBeenCalledTimes(stage === "mount" ? 1 : 0);
  expect(report).toHaveBeenCalledWith(failure);
  task.close();
  expect(options.release).toHaveBeenCalledOnce();
});
