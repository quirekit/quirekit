import { createEditor, type QuireEditor } from "@quirekit/core";
import { StarterKit } from "@quirekit/starter-kit";
import { afterEach, describe, expect, it, vi } from "vitest";
import { canvasViewExtension } from "../canvas/extension";
import { FakeCanvasMountDocument } from "../../../test-support/mount/canvas";

/** Minimal KeyboardEvent stand-in for the Node test environment. */
class TestKeyboardEvent {
  /** Pressed key name. */
  readonly key: string;
  /** Whether Alt is held. */
  readonly altKey: boolean;
  /** Whether Ctrl is held. */
  readonly ctrlKey: boolean;
  /** Whether Meta is held. */
  readonly metaKey: boolean;
  /** Whether Shift is held. */
  readonly shiftKey: boolean;

  /**
   * Creates a keyboard event from its init dictionary.
   *
   * @param _type - Event type, unused by keymap handlers.
   * @param init - Key and modifier state.
   */
  constructor(_type: string, init: KeyboardEventInit = {}) {
    this.key = init.key ?? "";
    this.altKey = init.altKey ?? false;
    this.ctrlKey = init.ctrlKey ?? false;
    this.metaKey = init.metaKey ?? false;
    this.shiftKey = init.shiftKey ?? false;
  }

  /** No-op default prevention. */
  preventDefault(): void {}

  /** No-op propagation stop. */
  stopPropagation(): void {}
}

/**
 * Mounts a canvas editor whose keymap handlers receive the mounted view.
 *
 * @returns Mounted editor with the caret at the end of "hello".
 */
function mountEditor(): QuireEditor {
  const ownerDocument = new FakeCanvasMountDocument();
  const host = ownerDocument.createElement("section");
  const editor = createEditor({
    extensions: [StarterKit, canvasViewExtension({ runtime: { width: 320, height: 180 } })],
    content: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "hello" }] }] }
  }) as QuireEditor;

  editor.mount({
    mode: "canvas",
    element: host as unknown as HTMLElement,
    ownerDocument: ownerDocument as unknown as Document
  });
  editor.commands.setTextSelection(6);

  return editor;
}

describe("mounted view keyboard commands", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("runs keymap handlers that call a detached view.dispatch", () => {
    vi.stubGlobal("KeyboardEvent", TestKeyboardEvent);
    const editor = mountEditor();

    expect(editor.commands.enter()).toBe(true);
    expect(editor.state.doc.childCount).toBe(2);
    expect(editor.commands.keyboardShortcut("Enter")).toBe(true);
    expect(editor.state.doc.childCount).toBe(3);

    editor.destroy();
  });
});
