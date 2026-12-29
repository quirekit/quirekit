// @vitest-environment happy-dom
import { act, createElement, StrictMode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, expect, expectTypeOf, it, vi } from "vitest";
import { createMsfeEditor, type MsfeEditor } from "@quirekit/msfe-core";
import { useMsfeState, type ReactStateSelector } from "./index";

const roots: Root[] = [];
const editors: MsfeEditor[] = [];
vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount());
  for (const editor of editors.splice(0)) editor.destroy();
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

/** @param markdown - Initial source. @returns Independently disposable editor. */
function createEditor(markdown: string): MsfeEditor {
  const parent = document.body.appendChild(document.createElement("div"));
  const editor = createMsfeEditor({ parent, markdown });
  editors.push(editor);
  return editor;
}

/** @returns Test component mount and observable text. */
function mount() {
  const element = document.body.appendChild(document.createElement("div"));
  const root = createRoot(element);
  roots.push(root);
  return { element, root };
}

/** @param props - Borrowed editor. @returns The current accepted text length. */
function Length(props: { editor?: MsfeEditor | null }) {
  const state = useMsfeState(props.editor);
  expectTypeOf(state).toEqualTypeOf<MsfeEditor["state"] | undefined>();
  return createElement("output", null, state?.doc.length ?? "missing");
}

it("renders missing editors safely on the server without registering a listener", () => {
  expect(renderToString(createElement(Length))).toContain("missing");
  const editor = createEditor("abc");
  const subscribe = vi.spyOn(editor, "subscribeState");
  expect(renderToString(createElement(Length, { editor }))).toContain(">3<");
  expect(subscribe).not.toHaveBeenCalled();
});

it("switches instances, observes replacements and clears destroyed editors", () => {
  const { element, root } = mount();
  const first = createEditor("a"), second = createEditor("bb");
  act(() => root.render(createElement(Length, { editor: first })));
  expect(element.textContent).toBe("1");
  act(() => root.render(createElement(Length, { editor: second })));
  act(() => first.destroy());
  expect(element.textContent).toBe("2");
  act(() => { second.replaceDocument("three", "new"); });
  expect(element.textContent).toBe("5");
  act(() => second.destroy());
  expect(element.textContent).toBe("missing");
  act(() => root.render(createElement(Length, { editor: first })));
  expect(element.textContent).toBe("missing");
});

it("keeps equal projections stable and subscribes only during the StrictMode consumer lifetime", () => {
  const { element, root } = mount();
  const editor = createEditor("abc");
  const select = vi.fn((state: MsfeEditor["state"]) => ({ length: state.doc.length }));
  const selector: ReactStateSelector<{ length: number }> = { select, equal: (a, b) => a.length === b.length };
  const observe = vi.fn();
  /** @returns Only the field needed by the toolbar. */
  function Counter() {
    const value = useMsfeState(editor, selector);
    expectTypeOf(value).toEqualTypeOf<{ length: number } | undefined>();
    observe(value);
    return createElement("output", null, value?.length);
  }
  act(() => root.render(createElement(StrictMode, null, createElement(Counter))));
  const value = observe.mock.lastCall![0];
  const renders = observe.mock.calls.length;
  select.mockClear();
  act(() => { editor.applyChanges({ documentId: editor.documentId, baseRevision: editor.revision, changes: { from: 0, to: 1, insert: "d" } }); });
  expect(select).toHaveBeenCalledOnce();
  expect(observe).toHaveBeenCalledTimes(renders);
  act(() => root.render(createElement(StrictMode, null, createElement(Counter))));
  expect(observe.mock.lastCall![0]).toBe(value);
  act(() => { editor.applyChanges({ documentId: editor.documentId, baseRevision: editor.revision, changes: { from: 0, insert: "e" } }); });
  expect(element.textContent).toBe("4");
  act(() => root.render(null));
  select.mockClear();
  act(() => { editor.replaceDocument("detached", "another"); });
  expect(select).not.toHaveBeenCalled();
});

it("adopts a new selector for the same editor and releases the old subscription", () => {
  const { element, root } = mount();
  const editor = createEditor("abc");
  const original = vi.fn((state: MsfeEditor["state"]) => state.doc.length);
  /** @param props - Projection chosen by the parent. @returns Its current value. */
  function Selected(props: ReactStateSelector<number>) {
    return createElement("output", null, useMsfeState(editor, props));
  }
  act(() => root.render(createElement(Selected, { select: original })));
  expect(element.textContent).toBe("3");
  act(() => root.render(createElement(Selected, { select: state => state.doc.lines })));
  original.mockClear();
  act(() => { editor.replaceDocument("a\nb", "other"); });
  expect(element.textContent).toBe("2");
  expect(original).not.toHaveBeenCalled();
});
