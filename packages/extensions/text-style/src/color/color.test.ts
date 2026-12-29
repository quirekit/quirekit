import { Editor } from "@quirekit/core";
import { Document } from "@quirekit/extension-document";
import { Paragraph } from "@quirekit/extension-paragraph";
import { Text } from "@quirekit/extension-text";
import { describe, expect, it } from "vitest";
import { TextStyle } from "../text-style";
import { TextStyleKit } from "../text-style-kit";

/** @param textEffect - Direct text effect of the whole paragraph. @returns Editor with one red word. */
function createColoredEditor(textEffect: unknown): Editor {
  return new Editor({
    extensions: [Document, Paragraph, Text, TextStyle, TextStyleKit],
    content: { type: "doc", content: [{ type: "paragraph", content: [
      { type: "text", text: "effect", marks: [{ type: "textStyle", attrs: { color: "#ff0000", textEffect } }] }
    ] }] }
  });
}

/** @param editor - Edited document. @returns Text and its color and effect in document order. */
function readRuns(editor: Editor): unknown[] {
  return (editor.getJSON().content?.[0]?.content ?? []).map(({ text, marks }) =>
    [text, marks?.[0]?.attrs?.color, marks?.[0]?.attrs?.textEffect]);
}

describe("text color command", () => {
  const solid = { type: "solid", color: "#0000FF", opacity: 1 };
  const outline = { width: 1, color: "#404040", opacity: 1 };

  it("drops the solid effect fill that would cover the new color", () => {
    const editor = createColoredEditor({ fill: solid, outline });
    editor.commands.setTextSelection({ from: 1, to: 4 });
    expect(editor.commands.setColor("#00ff00")).toBe(true);
    expect(readRuns(editor)).toEqual([
      ["eff", "#00ff00", { outline }], ["ect", "#ff0000", { fill: solid, outline }]
    ]);
    editor.destroy();
  });

  it("types in the new color after a caret change and keeps other fills", () => {
    const editor = createColoredEditor({ fill: solid });
    editor.commands.setTextSelection(7);
    editor.commands.setColor("#00ff00");
    editor.commands.insertContent("!");
    expect(readRuns(editor).at(-1)).toEqual(["!", "#00ff00", null]);
    editor.destroy();

    const hollow = createColoredEditor({ fill: { type: "none" }, outline });
    hollow.commands.setTextSelection({ from: 1, to: 7 });
    hollow.commands.setColor("#00ff00");
    expect(readRuns(hollow)).toEqual([["effect", "#00ff00", { fill: { type: "none" }, outline }]]);
    hollow.destroy();
  });
});
