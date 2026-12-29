// @vitest-environment happy-dom
import { act, createElement, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createMsfeEditor, type MsfeEditor } from "@quirekit/msfe-core";
import { MsfeEditorContent } from "./editor";

vi.mock("@quirekit/msfe-core", async original => {
  const core = await original<typeof import("@quirekit/msfe-core")>();
  return { ...core, createMsfeEditor: vi.fn(core.createMsfeEditor) };
});

vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
let root: ReturnType<typeof createRoot>;
beforeEach(() => { root = createRoot(document.body.appendChild(document.createElement("div"))); });
afterEach(() => {
  act(() => root.unmount());
  document.body.replaceChildren();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

it("releases the component host before reporting a creation failure and never calls ready", () => {
  const failure = new Error("editor creation failed");
  const onReady = vi.fn(), released = vi.fn();
  vi.mocked(createMsfeEditor).mockImplementationOnce(options => {
    vi.spyOn(options.componentHost!, "destroy").mockImplementation(released);
    throw failure;
  });
  const onError = vi.fn(() => { expect(released).toHaveBeenCalledOnce(); });
  act(() => root.render(createElement(MsfeEditorContent, { options: { onError }, onReady })));
  expect(onError).toHaveBeenCalledExactlyOnceWith(failure);
  expect(onReady).not.toHaveBeenCalled();
  act(() => root.render(null));
  expect(released).toHaveBeenCalledOnce();
});

it("propagates unhandled mount failures after releasing the host", () => {
  const failure = new Error("missing source");
  const released = vi.fn();
  vi.mocked(createMsfeEditor).mockImplementationOnce(options => {
    vi.spyOn(options.componentHost!, "destroy").mockImplementation(released);
    throw failure;
  });
  expect(() => act(() => root.render(createElement(MsfeEditorContent, { options: {} })))).toThrow(failure);
  expect(released).toHaveBeenCalledOnce();
});

it("disposes the editor when a ready callback throws before effect cleanup is registered", () => {
  const failure = new Error("ready failed");
  const onError = vi.fn();
  const onReady = vi.fn((_editor: MsfeEditor) => { throw failure; });
  expect(() => act(() => root.render(createElement(MsfeEditorContent, { options: { onError }, onReady }))))
    .toThrow(failure);
  expect(onReady.mock.calls[0]![0].scope.disposed).toBe(true);
  expect(onError).not.toHaveBeenCalled();
});

it("owns a fresh editor for each StrictMode effect, even when the host rerenders", () => {
  const ready = vi.fn<(editor: MsfeEditor) => void>();
  const content = createElement(StrictMode, null, createElement(MsfeEditorContent, { options: { markdown: "one" }, onReady: ready }));
  act(() => root.render(content));
  expect(ready).toHaveBeenCalledTimes(2);
  const first = ready.mock.calls[0]![0], current = ready.mock.calls[1]![0];
  expect(first.scope.disposed).toBe(true);
  expect(current.scope.disposed).toBe(false);
  act(() => root.render(createElement(StrictMode, null, createElement(MsfeEditorContent, { options: { markdown: "two" }, onReady: ready }))));
  expect(ready).toHaveBeenCalledTimes(2);
  expect(current.getMarkdown()).toBe("one");
  act(() => root.render(null));
  expect(current.scope.disposed).toBe(true);
});
