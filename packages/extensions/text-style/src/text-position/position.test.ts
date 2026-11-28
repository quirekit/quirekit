// @vitest-environment happy-dom
import { Editor } from "@quirekit/core";
import { describe, expect, it } from "vitest";
import { TextStyle } from "../text-style";
import { createTextStyleTestExtensions } from "../testing/extensions";
import { exportLitAstTextStyleSnapshot, importLitAstTextStyleSnapshot } from "../docx/snapshot";
import { resolveTextStyleCanvasStyle } from "../text-style/canvas-style";
import { renderTextStyleAttributes } from "../style-attributes";

/** @returns Isolated headless editor with one coloured run. */
function editorWith() {
  return new Editor({ extensions: [...createTextStyleTestExtensions(), TextStyle],
    content: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "H2O",
      marks: [{ type: "textStyle", attrs: { color: "#123456" } }] }] }] } });
}

describe("raised and lowered text (w:position)", () => {
  it("raises just the selected text and keeps every other run property", () => {
    const editor = editorWith();
    editor.commands.setTextSelection({ from: 2, to: 3 });
    expect(editor.commands.setTextPosition(-3)).toBe(true);
    expect(editor.state.doc.firstChild!.content.content.map(node => [node.text, node.marks[0]?.attrs.position]))
      .toEqual([["H", null], ["2", -3], ["O", null]]);
    expect(editor.getAttributes("textStyle")).toMatchObject({ position: -3, color: "#123456" });
    expect(editor.commands.unsetTextPosition()).toBe(true);
    expect(editor.getAttributes("textStyle")).toMatchObject({ position: null });
    editor.destroy();
  });

  it("accepts only whole half-points within Word's range", () => {
    const editor = editorWith();
    editor.commands.setTextSelection({ from: 1, to: 4 });
    for (const value of [0.25, 1585, Number.NaN]) expect(editor.commands.setTextPosition(value)).toBe(false);
    expect(editor.commands.setTextPosition(1.5)).toBe(true);
    editor.destroy();
  });

  it("projects an absolute baseline offset and round-trips through the DOCX snapshot", () => {
    const imported = importLitAstTextStyleSnapshot({ position: 4.5 }, "run");
    expect(imported).toMatchObject({ position: 4.5 });
    expect(exportLitAstTextStyleSnapshot(imported, "run")).toMatchObject({ position: 4.5 });
    expect(() => importLitAstTextStyleSnapshot({ position: 0.3 }, "run")).toThrow("textStyle.position");
    const editor = new Editor({ extensions: [...createTextStyleTestExtensions(), TextStyle],
      content: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "x",
        marks: [{ type: "textStyle", attrs: { position: 4.5 } }] }] }] } });
    const mark = editor.state.doc.firstChild!.firstChild!.marks[0]!;
    expect(resolveTextStyleCanvasStyle(mark)).toMatchObject({ baselineOffset: "4.5pt" });
    expect(renderTextStyleAttributes(mark.attrs)).toMatchObject({ "data-qk-text-position": "4.5" });
    editor.destroy();
  });
});
