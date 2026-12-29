// @vitest-environment happy-dom
import { StrictMode, act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { Editor, Extension } from "@quirekit/core";
import { StarterKit } from "@quirekit/starter-kit";
import { formatting, sameFormatting, useEditorState } from "./selection";

it("keeps a single transaction subscription through StrictMode, replacement and disposal", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const host = document.createElement("div");
  const root = createRoot(host);
  const created = vi.fn(), destroyed = vi.fn();
  const extension = Extension.create({ name: "lifetime", onCreate: created, onDestroy: destroyed });
  const first = new Editor({ extensions: [StarterKit, extension], content: "<p>first</p>" });
  const next = new Editor({ extensions: [StarterKit, extension], content: "<p>second</p>" });
  const project = vi.fn((editor: Editor) => editor.state.doc.textContent);
  const rendered = vi.fn();
  /** @param props - Editor selected by the host. @returns The shared document text. */
  function Inspector(props: { editor: Editor }) {
    const text = useEditorState(props.editor, project);
    rendered(text);
    return text ?? "closed";
  }
  /** @param editor - New document to observe. */
  function display(editor: Editor) {
    act(() => root.render(createElement(StrictMode, null, createElement(Inspector, { editor }))));
  }
  try {
    display(first);
    expect(host.textContent).toBe("first");
    expect(created).toHaveBeenCalledTimes(2);
    project.mockClear();
    rendered.mockClear();
    act(() => { first.commands.setTextSelection(2); });
    expect(project).toHaveBeenCalledTimes(1);
    expect(rendered).not.toHaveBeenCalled();
    act(() => { first.commands.insertContent("!"); });
    expect(host.textContent).toBe("f!irst");

    display(next);
    expect(host.textContent).toBe("second");
    project.mockClear();
    act(() => { first.commands.insertContent("?"); first.destroy(); });
    expect(project).not.toHaveBeenCalled();
    expect(host.textContent).toBe("second");
    act(() => next.destroy());
    expect(host.textContent).toBe("closed");
  } finally {
    act(() => root.unmount());
    first.destroy();
    next.destroy();
    vi.unstubAllGlobals();
  }
  expect(destroyed).toHaveBeenCalledTimes(2);
});

it.each([["one render", true], ["two renders", false]])("shows undo and redo for the current state when the caret moves right after an edit, in %s", (_name, together) => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const host = document.createElement("div");
  const root = createRoot(host);
  const editor = new Editor({ extensions: [StarterKit], content: "<p>Prose</p>" });
  /** @returns Availability of undo and redo as shown to the user. */
  function History() {
    const flags = useEditorState(editor, formatting, sameFormatting);
    return `${flags?.canUndo} ${flags?.canRedo}`;
  }
  /** @param edit - Document change that the caret move follows. */
  function editThenMove(edit: () => void) {
    const move = () => { editor.commands.setTextSelection(6); };
    if (together) act(() => { edit(); move(); });
    else { act(edit); act(move); }
  }
  try {
    act(() => root.render(createElement(History)));
    expect(host.textContent).toBe("false false");
    editThenMove(() => { editor.chain().setTextSelection({ from: 1, to: 4 }).toggleBold().run(); });
    expect(host.textContent).toBe("true false");
    editThenMove(() => { editor.commands.undo(); });
    expect(host.textContent).toBe("false true");
  } finally {
    act(() => root.unmount());
    editor.destroy();
    vi.unstubAllGlobals();
  }
});
