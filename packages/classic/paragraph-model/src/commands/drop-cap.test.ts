import { QuireEditor } from "@quirekit/core";
import { StarterKit } from "@quirekit/starter-kit";
import { describe, expect, it } from "vitest";
import { WordParagraph } from "../extension";
import { measureWordParagraphDropCap, resolveWordParagraphFormatting } from "../model";

/** @returns Editor with a body paragraph followed by a second one, caret in the first. */
function createEditor(): QuireEditor {
  return new QuireEditor({ extensions: [StarterKit, WordParagraph], content: { type: "doc", content: [
    { type: "paragraph", content: [{ type: "text", text: "首字下沉" }] },
    { type: "paragraph", content: [{ type: "text", text: "下一段" }] }
  ] } });
}

/** @param editor - Editor. @returns Paragraph texts with their drop cap frames and exact line heights. */
function read(editor: QuireEditor) {
  const blocks: unknown[] = [];
  editor.state.doc.forEach(node => {
    const formatting = resolveWordParagraphFormatting(node.attrs.wordParagraph);
    blocks.push([node.textContent, formatting.frame?.dropCap ?? null, formatting.frame?.lines ?? null, formatting.spacing?.line?.value ?? null]);
  });
  return blocks;
}

describe("Word drop cap (ISO/IEC 29500-1 §17.3.1.11)", () => {
  it("sizes the letter and the paragraph to span the lines, as WPS writes three lines beside 10.5 pt text", () => {
    expect(measureWordParagraphDropCap(3, 13.53)).toEqual({ fontSizePoints: 37.5, lineTwips: 812 });
  });

  it("moves the first letter into a frame paragraph, updates it, and merges it back", () => {
    const editor = createEditor();
    try {
      editor.commands.setTextSelection(3);
      const options = { position: "drop" as const, lines: 3, fontFamily: null, distanceTwips: 0, lineHeightPoints: 13.53 };
      expect(editor.commands.setWordParagraphDropCap(options)).toBe(true);
      expect(read(editor)).toEqual([["首", "drop", 3, 812], ["字下沉", null, null, null], ["下一段", null, null, null]]);
      expect(editor.state.pm.selection.$from.parent.textContent).toBe("字下沉");

      expect(editor.commands.setWordParagraphDropCap({ ...options, position: "margin", lines: 2 })).toBe(true);
      expect(read(editor).slice(0, 2)).toEqual([["首", "margin", 2, 541], ["字下沉", null, null, null]]);
      expect(resolveWordParagraphFormatting(editor.state.doc.firstChild?.attrs.wordParagraph).frame?.hAnchor).toBe("page");

      expect(editor.commands.setWordParagraphDropCap({ ...options, position: "none" })).toBe(true);
      expect(read(editor)).toEqual([["首字下沉", null, null, null], ["下一段", null, null, null]]);
      expect(editor.commands.setWordParagraphDropCap({ ...options, position: "none" })).toBe(false);
    } finally { editor.destroy(); }
  });
});
