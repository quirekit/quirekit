// @vitest-environment happy-dom
import { Editor, Node } from "@quirekit/core";
import { encodeLitAstPreservation } from "@quirekit/lit-docx-contract";
import { describe, expect, it } from "vitest";
import { TextStyle } from "../text-style";
import { createTextStyleTestExtensions } from "../testing/extensions";
import { importLitAstTextStyleSnapshot, exportLitAstTextStyleSnapshot } from "../docx/snapshot";
import { readTextStylePreservation } from "../docx/preservation";
import { readTextScale } from "./value";
import { resolveTextStyleCanvasStyle } from "../text-style/canvas-style";
import { readRunWidthGroup } from "../docx/fit-text";

/**
 * @param attrs - Initial character attributes.
 * @returns Isolated headless editor. */
function editorWith(attrs: Record<string, unknown> = {}) {
  return new Editor({ extensions: [...createTextStyleTestExtensions(), TextStyle],
    content: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "AB中文",
      marks: [{ type: "textStyle", attrs }] }] }] } });
}

describe("character width authoring", () => {
  it("preserves a fitted span until a different percentage replaces the group", () => {
    const fit = { "w:fitText": [], ":@": { "@_w:val": "900" } };
    const other = { "w:someOtherProperty": [] };
    const source = { textScale: 44, _rPrPreservation: { rawChildren: [fit, other] } };
    const editor = editorWith(importLitAstTextStyleSnapshot(source, "run[0]"));
    editor.commands.setTextSelection({ from: 2, to: 4 });
    editor.commands.setTextScale(44);
    const mark = editor.state.doc.firstChild!.firstChild!.marks[0]!;
    expect(resolveTextStyleCanvasStyle(mark)).toMatchObject({ horizontalScale: 0.44, inlineFit: { key: "0", width: 60 } });
    expect(exportLitAstTextStyleSnapshot(mark.attrs, "run[0]")).toEqual(source);
    editor.commands.setTextScale(60);
    const nodes = editor.state.doc.firstChild!.content.content;
    expect(nodes.map(n => n.marks[0]!.attrs.textScale)).toEqual([44, 60, 44]);
    for (const node of nodes) {
      const style = node.marks[0]!;
      expect(resolveTextStyleCanvasStyle(style)?.inlineFit).toBeUndefined();
      expect(exportLitAstTextStyleSnapshot(style.attrs, "run[0]")._rPrPreservation).toEqual({ rawChildren: [other] });
    }
    editor.destroy();
  });
  it("restores the original width only after an intact group returns to its imported percentage", () => {
    const fit = { "w:fitText": [], ":@": { "@_w:val": "8992", "@_w:id": "9" } };
    const source = { textScale: 44, _rPrPreservation: { rawChildren: [fit] } };
    const editor = editorWith(importLitAstTextStyleSnapshot(source, "run[0]"));
    /** @returns Current first run as exported. */
    const snapshot = () => exportLitAstTextStyleSnapshot(editor.state.doc.firstChild!.firstChild!.marks[0]!.attrs, "run[0]");
    editor.commands.setTextSelection({ from: 1, to: 5 });
    for (const percent of [45, 43]) {
      editor.commands.setTextScale(percent);
      expect(snapshot()).toEqual({ textScale: percent });
    }
    editor.commands.setTextScale(44);
    expect(snapshot()).toEqual(source);
    editor.commands.setTextScale(45);
    editor.commands.setTextSelection({ from: 2, to: 3 });
    editor.commands.setTextScale(44);
    editor.commands.setTextSelection({ from: 1, to: 5 });
    editor.commands.setTextScale(44);
    expect(snapshot()).toEqual({ textScale: 44 });
    editor.destroy();
  });
  it("releases only the contiguous width group touched by clearing a percentage", () => {
    /**
     * @param text - One styled member.
     * @param id - Identifier, reusable after a boundary.
     * @param width - Direct target width in twips.
     * @returns A canonical text node with retained run properties.
     */
    const member = (text: string, id: number, width = 900) => ({
      type: "text", text, marks: [{ type: "textStyle", attrs: importLitAstTextStyleSnapshot({
        color: text === "B" ? "#112233" : "#334455", textScale: 44,
        _rPrPreservation: { rawChildren: [{ "w:fitText": [], ":@": { "@_w:val": width, "@_w:id": id } }] }
      }, "run") }]
    });
    const editor = new Editor({ extensions: [...createTextStyleTestExtensions(), TextStyle],
      content: { type: "doc", content: [{ type: "paragraph", content: [
        member("A", 1), member("B", 1), member("C", 1), member("D", 1, 960), member("E", 1), member("F", 2)
      ] }] } });
    editor.commands.setTextSelection({ from: 2, to: 3 });
    expect(editor.commands.unsetTextScale()).toBe(true);
    const styles = editor.state.doc.firstChild!.content.content.map(node => resolveTextStyleCanvasStyle(node.marks[0]!));
    expect(styles.map(style => style?.inlineFit?.width)).toEqual([undefined, undefined, undefined, 64, 60, 60]);
    expect(styles.map(style => style?.horizontalScale)).toEqual([0.44, undefined, 0.44, 0.44, 0.44, 0.44]);
    editor.destroy();
  });
  it("projects only valid manual widths without inventing groups for malformed data", () => {
    const valid = { "@_w:id": "007", "@_w:val": "31680" };
    /** @param attrs - Original OOXML attributes. @returns Resolved neutral width, when valid. */
    const group = (attrs: Record<string, unknown>) => readRunWidthGroup({ rawChildren: [{ "w:fitText": [], ":@": attrs }] });
    expect(group(valid)).toEqual({ key: "7", width: 2112 });
    for (const value of ["0", "31681", "-1", "1.5", "1e3", undefined]) {
      expect(group({ ...valid, "@_w:val": value })).toBeUndefined();
    }
    expect(group({ ...valid, "@_w:id": "x" })).toBeUndefined();
  });
  it("rejects a selected non-text object without dispatching", () => {
    const object = Node.create({ name: "object", group: "block", atom: true });
    const editor = new Editor({ extensions: [...createTextStyleTestExtensions(), TextStyle, object],
      content: { type: "doc", content: [{ type: "object" }] } });
    editor.commands.setNodeSelection(0);
    const before = editor.state.pm;
    expect(editor.commands.setTextScale(80)).toBe(false);
    expect(editor.state.pm).toBe(before);
    editor.destroy();
  });
  it("edits just the selected text and distinguishes normal from inheritance", () => {
    const editor = editorWith({ color: "#123456" });
    editor.commands.setTextSelection({ from: 2, to: 4 });
    expect(editor.commands.setTextScale(80)).toBe(true);
    expect(editor.state.doc.firstChild!.content.content.map(n => [n.text, n.marks[0]?.attrs.textScale]))
      .toEqual([["A", null], ["B中", 80], ["文", null]]);
    expect(editor.commands.setTextScale(100)).toBe(true);
    expect(editor.getAttributes("textStyle")).toMatchObject({ textScale: 100, color: "#123456" });
    expect(editor.commands.unsetTextScale()).toBe(true);
    expect(editor.getAttributes("textStyle")).toMatchObject({ textScale: null, color: "#123456" });
  });
  it("keeps stored marks and retires legacy scale without discarding other metadata", () => {
    const legacy = encodeLitAstPreservation({ attributes: { textScale: 120, kern: 8 }, editable: {} });
    const editor = editorWith({ litAstTextStylePreservation: legacy, letterSpacing: "2pt" });
    editor.commands.setTextSelection(2);
    expect(readTextScale(editor.state.pm.selection.$from.marks()[0]!.attrs)).toBe(120);
    expect(editor.commands.unsetTextScale()).toBe(true);
    const attrs = editor.state.pm.storedMarks!.find(m => m.type.name === "textStyle")!.attrs;
    expect(attrs.letterSpacing).toBe("2pt");
    expect(readTextScale(attrs)).toBeUndefined();
    expect(readTextStylePreservation(attrs.litAstTextStylePreservation)?.attributes).toEqual({ kern: 8 });
  });
  it.each([0, 601, 80.5, NaN, Infinity, "80", null])("rejects invalid command input %s without a transaction", value => {
    const editor = editorWith();
    editor.commands.setTextSelection({ from: 1, to: 5 });
    const state = editor.state.pm;
    expect(editor.commands.setTextScale(value as number)).toBe(false);
    expect(editor.state.pm).toBe(state);
  });
  it("projects one ratio and preserves HTML and DOCX including explicit 100", () => {
    const editor = editorWith({ textScale: 80 });
    expect(resolveTextStyleCanvasStyle(editor.state.doc.firstChild!.firstChild!.marks[0]!)).toMatchObject({ horizontalScale: 0.8 });
    expect(editor.getHTML()).toContain('data-qk-text-scale="80"');
    const html = new Editor({ extensions: [...createTextStyleTestExtensions(), TextStyle], content: editor.getHTML() });
    expect(html.state.doc.firstChild!.firstChild!.marks[0]!.attrs.textScale).toBe(80);
    html.destroy();
    for (const textScale of [1, 80, 100, 120, 600]) {
      const canonical = importLitAstTextStyleSnapshot({ textScale }, "run[0]");
      expect(canonical).toEqual({ textScale });
      expect(exportLitAstTextStyleSnapshot(canonical, "run[0]")).toEqual({ textScale });
    }
    expect(() => importLitAstTextStyleSnapshot({ textScale: 0 }, "run[0]")).toThrow("run[0]");
  });
});
