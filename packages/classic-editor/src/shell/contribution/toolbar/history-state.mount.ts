// @vitest-environment happy-dom

import { nextTick } from "vue";
import { afterEach, expect, it, vi } from "vitest";
import { createClassicEditor } from "../../../runtime";

vi.mock("../../../runtime/document-fonts", () => ({
  createClassicEditorDocumentFontReadiness: () => ({
    update: () => undefined, destroy: () => undefined,
    resolveFamily: (family: string) => Promise.resolve({ requestedFamily: family, renderedFamily: null, status: "fallback", source: "fallback" })
  }),
  gateClassicEditorFirstPaint: () => () => undefined,
  releaseClassicInitialRender: () => undefined
}));

const cleanups: (() => void)[] = [];

afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
  localStorage.clear();
  document.body.replaceChildren();
});

/** @returns A mounted editor over one line of text and a reader of its Home buttons. */
function mountToolbar() {
  const root = document.createElement("div");
  document.body.append(root);
  const instance = createClassicEditor({
    surfaceMode: "user",
    document: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Prose" }] }] }
  });
  cleanups.push(() => instance.destroy());
  instance.mount(root);
  /** @param id - Home command. @returns Whether its button is available. */
  const enabled = (id: string) => {
    const button = root.querySelector(`[data-action="ribbon.${id}"]`);
    if (!button) throw new Error(`The Home row shows no ${id} button.`);
    return button.getAttribute("aria-disabled") !== "true";
  };
  /** @returns Availability of undo, redo and clear formatting, in that order. */
  const states = () => ["undo", "redo", "clear-formatting"].map(enabled);
  return { editor: instance.editor!, states };
}

it.each([
  ["in one update", async () => undefined],
  ["in two updates", async () => { await nextTick(); }]
])("shows undo, redo and clear formatting for the current state when the caret moves right after an edit, %s", async (_name, between) => {
  const { editor, states } = mountToolbar();
  await nextTick();
  expect(states().slice(0, 2)).toEqual([false, false]);

  editor.commands.setTextSelection({ from: 1, to: 4 });
  editor.commands.toggleBold();
  await between();
  expect(editor.state.doc.firstChild!.childCount).toBe(2);
  editor.commands.setTextSelection(6);
  await nextTick();
  expect(states()).toEqual([true, false, false]);
  editor.commands.setTextSelection({ from: 1, to: 4 });
  await nextTick();
  expect(states()).toEqual([true, false, true]);

  editor.commands.undo();
  await between();
  editor.commands.setTextSelection(6);
  await nextTick();
  expect(states()).toEqual([false, true, false]);
});

it("keeps undo unavailable when bold only prepares the next typed character", async () => {
  const { editor, states } = mountToolbar();
  editor.commands.setTextSelection(3);
  editor.commands.toggleBold();
  editor.commands.setTextSelection(6);
  await nextTick();
  expect(editor.can().undo()).toBe(false);
  expect(states()[0]).toBe(false);
});
