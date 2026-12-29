import { QuireEditor } from "@quirekit/core";
import { StarterKit } from "@quirekit/starter-kit";
import { WordParagraph } from "@quirekit/classic-paragraph-model";
import { describe, expect, it } from "vitest";
import { WordNumbering } from "../extension";
import { resolveWordNumberingMarkers } from "../resolver";

/** @param editor - Editor whose view receives the key. @returns Whether Backspace was consumed. */
function pressBackspace(editor: QuireEditor): boolean {
  return editor.view.someProp("handleKeyDown", handler => handler(editor.view, { key: "Backspace", keyCode: 8 } as KeyboardEvent)) === true;
}

describe("Backspace at the start of a numbered paragraph", () => {
  it("takes the number off and keeps the text where it was", () => {
    const editor = new QuireEditor({
      extensions: [StarterKit, WordParagraph, WordNumbering],
      content: { type: "doc", content: [
        { type: "paragraph", content: [{ type: "text", text: "one" }] },
        { type: "paragraph", content: [{ type: "text", text: "two" }] }
      ] }
    });
    editor.commands.setTextSelection({ from: 1, to: 9 });
    editor.commands.toggleWordOrderedList();
    const position = editor.state.doc.child(0).nodeSize;
    const listed = resolveWordNumberingMarkers(editor.state.doc).get(position)!.indentation;
    editor.commands.setTextSelection(position + 1);

    expect(pressBackspace(editor)).toBe(true);
    const paragraph = editor.state.doc.child(1);
    expect(editor.state.doc.childCount).toBe(2);
    expect(paragraph.attrs.wordNumbering).toBeNull();
    expect(paragraph.attrs.wordParagraph.indentation).toMatchObject({ start: listed.start, firstLine: { unit: "dxa", value: 0 } });
    expect(listed.start).not.toBeNull();

    editor.destroy();
  });
});
