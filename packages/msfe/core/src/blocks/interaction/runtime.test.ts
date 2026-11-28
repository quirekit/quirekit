// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import { EditorState } from "@quirekit/cm-state";
import type { EditorView, ViewUpdate } from "@quirekit/cm-view";
import type { MsfeEditor } from "../../editor/types";
import { compositionEffect, compositionField, modeFacet } from "../../state/fields";
import { SourceBlockInteraction } from "./runtime";

/** @returns An interaction on a live source, with the host observer and one accepted text update. */
function setup() {
  const state = EditorState.create({ doc: "first\n\nsecond", extensions: [compositionField, modeFacet.of("live")] });
  const view = { dom: document.createElement("div"), state, hasFocus: false, requestMeasure: vi.fn(), root: document } as unknown as EditorView;
  const change = vi.fn();
  const editor = { captureTarget: () => ({}), focus: vi.fn(), run: vi.fn() } as unknown as MsfeEditor;
  const interaction = new SourceBlockInteraction(view, () => editor, { change, openMenu: vi.fn() });
  const typed = { view, state, startState: state, docChanged: true, selectionSet: true, focusChanged: false, geometryChanged: false, viewportChanged: false, transactions: [] } as unknown as ViewUpdate;
  return { interaction, view, change, typed };
}

describe("block controls during text input", () => {
  it("stay mounted and re-measure instead of being retired on every keystroke", () => {
    const { interaction, view, change, typed } = setup();
    interaction.update(typed);
    expect(change).not.toHaveBeenCalled();
    expect(view.requestMeasure).toHaveBeenCalledTimes(1);
    interaction.destroy();
  });

  it("are retired when an edit invalidates an open menu", () => {
    const { interaction, change, typed } = setup();
    (interaction as unknown as { pinned: boolean }).pinned = true;
    interaction.update(typed);
    expect(change).toHaveBeenCalledWith(null);
    interaction.destroy();
  });

  it("stay mounted and keep following the caret while an input method composes", () => {
    const { interaction, view, change, typed } = setup();
    const composing = view.state.update({ effects: compositionEffect.of(true) }).state;
    (view as { state: EditorState }).state = composing;
    interaction.update({ ...typed, state: composing, docChanged: false, selectionSet: false } as unknown as ViewUpdate);
    expect(change).not.toHaveBeenCalled();
    expect(view.requestMeasure).toHaveBeenCalledTimes(1);

    // The measured block is published as usual, so the mounted handle is never replaced by null.
    const block = { name: "Paragraph", from: 0, to: 5 }, rect = { left: 0, top: 0, width: 100, height: 24 };
    const { write } = vi.mocked(view.requestMeasure).mock.calls[0]![0] as { write(value: unknown, view: EditorView): void };
    write({ kind: "block", block, rect, firstLine: rect, drop: null }, view);
    expect(change).toHaveBeenCalledTimes(1);
    expect(change).toHaveBeenLastCalledWith(expect.objectContaining({ block, rect }));
    interaction.destroy();
  });

  it("refuse drags and menus until the composition ends", () => {
    const { interaction, view, change, typed } = setup();
    const composing = view.state.update({ effects: compositionEffect.of(true) }).state;
    (view as { state: EditorState }).state = composing;
    interaction.update({ ...typed, state: composing, docChanged: false, selectionSet: false } as unknown as ViewUpdate);
    const block = { name: "Paragraph", from: 0, to: 5 }, rect = { left: 0, top: 0, width: 100, height: 24 };
    const { write } = vi.mocked(view.requestMeasure).mock.calls[0]![0] as { write(value: unknown, view: EditorView): void };
    write({ kind: "block", block, rect, firstLine: rect, drop: null }, view);
    const press = { button: 0, isPrimary: true, pointerId: 1, clientX: 0, clientY: 0, preventDefault: vi.fn() };
    change.mock.calls[0]![0].press(press as unknown as PointerEvent);
    expect(press.preventDefault).not.toHaveBeenCalled();
    expect((interaction as unknown as { gesture: unknown }).gesture).toBeNull();
    interaction.destroy();
  });

  it("close an open menu when a composition starts", () => {
    const { interaction, view, change, typed } = setup();
    (interaction as unknown as { pinned: boolean }).pinned = true;
    const composing = view.state.update({ effects: compositionEffect.of(true) }).state;
    (view as { state: EditorState }).state = composing;
    interaction.update({ ...typed, state: composing, docChanged: false, selectionSet: false } as unknown as ViewUpdate);
    expect(change).toHaveBeenCalledWith(null);
    interaction.destroy();
  });
});
