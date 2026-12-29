// @vitest-environment happy-dom
import { createMsfeEditor } from "@quirekit/msfe-core";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { MdProse } from "../reader";
import { Reader } from "./session";

vi.mock("../reader", () => ({ MdProse: vi.fn(() => null) }));

it("skips selection-only reading projections and unsubscribes on unmount", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const element = document.body.appendChild(document.createElement("div"));
  const editor = createMsfeEditor({ parent: element, markdown: "Alpha" });
  const root = createRoot(document.createElement("div"));
  try {
    act(() => root.render(createElement(Reader, { editor })));
    expect(MdProse).toHaveBeenCalledOnce();
    for (const anchor of [1, 2, 3]) {
      act(() => editor.setSelection(editor.state.update({ selection: { anchor } }).newSelection));
      expect(editor.state.selection.main.head).toBe(anchor);
    }
    act(() => root.render(createElement(Reader, { editor })));
    expect(MdProse).toHaveBeenCalledOnce();
    act(() => { editor.run(() => ({ changes: { from: 0, insert: "new " } })); });
    expect(MdProse).toHaveBeenCalledTimes(2);
    expect(vi.mocked(MdProse).mock.calls.at(-1)?.[0].state?.doc.toString()).toBe("new Alpha");
    act(() => root.render(null));
    act(() => { editor.undo(); });
    expect(MdProse).toHaveBeenCalledTimes(2);
  } finally {
    act(() => root.unmount());
    editor.destroy();
    element.remove();
    vi.unstubAllGlobals();
  }
});
