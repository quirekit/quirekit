import { describe, expect, it } from "vitest";
import { Editor, Node } from "@quirekit/core";
import { TextStyle } from "../text-style/text-style";
import { FontSize } from "./font-size";

const doc = Node.create({ name: "doc", topNode: true, content: "paragraph+" });
const paragraph = Node.create({ name: "paragraph", content: "text*", addAttributes: () => ({ size: { default: null } }) });
const text = Node.create({ name: "text" });

/** @returns Editor whose one paragraph gives its text `size` points when the resolver reads it. */
function editorOf(resolve: boolean, size: number | null = 11): Editor {
  const fontSize = resolve
    ? FontSize.configure({ resolveInheritedFontSize: textblock => textblock.attrs.size as number | null })
    : FontSize;
  return new Editor({
    extensions: [doc, paragraph, text, TextStyle, fontSize],
    content: { type: "doc", content: [{ type: "paragraph", attrs: { size }, content: [{ type: "text", text: "文字" }] }] }
  });
}

/** @returns The direct size of the first text, or of the stored marks at a caret. */
function sizeOf(editor: Editor): unknown {
  const marks = editor.state.pm.storedMarks ?? editor.state.doc.firstChild!.firstChild!.marks;
  return marks.find(mark => mark.type.name === "textStyle")?.attrs.fontSize;
}

describe("growing and shrinking text without a direct size", () => {
  for (const [from, to] of [[1, 3], [2, 2]] as const) {
    it(`steps from the size its paragraph gives it (${from}..${to})`, () => {
      for (const [command, expected] of [["increaseFontSize", "12pt"], ["decreaseFontSize", "10pt"]] as const) {
        const editor = editorOf(true);
        try {
          editor.commands.setTextSelection({ from, to });
          expect(editor.commands[command]()).toBe(true);
          expect(sizeOf(editor)).toBe(expected);
        } finally { editor.destroy(); }
      }
    });
  }

  it("steps from 12 pt without a resolver, or when it finds no size", () => {
    for (const editor of [editorOf(false), editorOf(true, null)]) {
      try {
        editor.commands.setTextSelection({ from: 1, to: 3 });
        expect(editor.commands.increaseFontSize()).toBe(true);
        expect(sizeOf(editor)).toBe("14pt");
      } finally { editor.destroy(); }
    }
  });
});
