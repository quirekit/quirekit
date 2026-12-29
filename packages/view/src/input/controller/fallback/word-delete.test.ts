import { createEditor, type QuireEditor } from "@quirekit/core";
import { StarterKit } from "@quirekit/starter-kit";
import { describe, expect, it } from "vitest";
import { createQuireEditorInputController } from "../..";

/** @param text - Paragraph text. @returns Editor with the caret at `|`, removed from the text. */
function fixture(text: string): QuireEditor {
  const editor = createEditor({ extensions: [StarterKit], content: {
    type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: text.replace("|", "") }] }]
  } });
  editor.commands.setTextSelection(1 + text.indexOf("|"));
  return editor;
}

/** @param editor - Editor. @param key - Key pressed. @param modifiers - Modifier keys held. @returns The paragraph text after it. */
function press(editor: QuireEditor, key: "Backspace" | "Delete", modifiers: { altKey?: boolean; metaKey?: boolean; ctrlKey?: boolean }): string {
  createQuireEditorInputController({ editor }).handleKeyDown({ key, ...modifiers });
  return editor.state.doc.textContent;
}

describe("deleting a word or to the line edge", () => {
  it("deletes the word before or after the caret with Option or Ctrl", () => {
    expect(press(fixture("hello world|"), "Backspace", { altKey: true })).toBe("hello ");
    expect(press(fixture("hello world|"), "Backspace", { ctrlKey: true })).toBe("hello ");
    expect(press(fixture("|hello world"), "Delete", { altKey: true })).toBe(" world");
  });

  it("deletes to the start of the line with Cmd", () => {
    expect(press(fixture("hello world|"), "Backspace", { metaKey: true })).toBe("");
  });

  it("deletes one character without a modifier", () => {
    expect(press(fixture("hello world|"), "Backspace", {})).toBe("hello worl");
  });
});
