import { QuireEditor } from "@quirekit/core";
import { StarterKit } from "@quirekit/starter-kit";
import { WordParagraph } from "@quirekit/classic-paragraph-model";
import { describe, expect, it } from "vitest";
import { WordStyles } from "../extension";
import { createDefaultWordParagraphStyleRegistry } from "../model";

/** @param editor - Editor whose view receives the key. @returns Whether Enter was consumed. */
function pressEnter(editor: QuireEditor): boolean {
  return editor.view.someProp("handleKeyDown", handler => handler(editor.view, { key: "Enter", keyCode: 13 } as KeyboardEvent)) === true;
}

/** @returns Editor whose heading uses an identifier that is not a built-in heading name, as Chinese Word writes. */
function createEditor(): QuireEditor {
  const registry = createDefaultWordParagraphStyleRegistry();
  const heading = { ...registry.styles.Heading2!, id: "2", next: registry.defaultParagraphStyleId };
  return new QuireEditor({
    extensions: [StarterKit, WordParagraph, WordStyles],
    content: { type: "doc", attrs: { wordStyleRegistry: { ...registry, styles: { ...registry.styles, 2: heading } } }, content: [
      { type: "paragraph", attrs: { wordParagraph: { styleId: "2" } }, content: [{ type: "text", text: "Title" }] }
    ] }
  });
}

describe("Enter and the next paragraph style", () => {
  it("starts the next paragraph in the style's next style at the end of a paragraph", () => {
    const editor = createEditor();
    editor.commands.setTextSelection(6);
    expect(pressEnter(editor)).toBe(true);
    expect(editor.state.doc.childCount).toBe(2);
    expect(editor.state.doc.child(0).attrs.wordParagraph.styleId).toBe("2");
    expect(editor.state.doc.child(1).attrs.wordParagraph?.styleId ?? null).toBeNull();
    editor.destroy();
  });

  it("keeps the style on both halves of a paragraph split in the middle", () => {
    const editor = createEditor();
    editor.commands.setTextSelection(3);
    pressEnter(editor);
    expect(editor.state.doc.childCount).toBe(2);
    expect([0, 1].map(index => editor.state.doc.child(index).attrs.wordParagraph?.styleId)).toEqual(["2", "2"]);
    editor.destroy();
  });
});
