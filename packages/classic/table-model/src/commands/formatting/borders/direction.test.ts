import { createEditor } from "@quirekit/core";
import { UndoRedo } from "@quirekit/extensions";
import type { Node as PMNode } from "@quirekit/pm";
import { describe, expect, it } from "vitest";
import { createQuireTableSourceFromWordMap } from "../../../layout/source/read";
import { createWordTableMap } from "../../../map";
import { WordTableExtensions } from "../../../schema";
import type { WordTableBorder } from "../../../types";
import type { WordTableCellBorderPreset } from "../../types";

const red: WordTableBorder = { style: "single", size: 24, color: "FF0000", space: 0, shadow: false, frame: false };
const row = { startRow: 0, startColumn: 0, rowSpan: 1, columnSpan: 3 };

/** @param bidiVisual - Whether the first column is drawn at the right. @returns One-row table editor with history. */
function createTableEditor(bidiVisual: boolean) {
  return createEditor({ extensions: [...WordTableExtensions, UndoRedo], content: { type: "doc", content: [{
    type: "wordTable", attrs: { bidiVisual }, content: [{ type: "wordTableRow",
      content: Array.from({ length: 3 }, () => ({ type: "wordTableCell", content: [{ type: "paragraph" }] })) }]
  }] } });
}

/** @param table - Table node. @returns Stored red edges as `column:side`, in column order. */
function storedRed(table: PMNode): string[] {
  return table.firstChild!.children.flatMap((cell, column) => (["left", "right"] as const)
    .filter(side => cell.attrs.borders?.[side]?.color === "FF0000").map(side => `${column}:${side}`));
}

/** @param table - Table node. @returns Red edges as the layout draws them. */
function drawnRed(table: PMNode): string[] {
  const source = createQuireTableSourceFromWordMap({ tableNode: table, tableMap: createWordTableMap(table), tableId: "t", tableRange: { from: 0, to: table.nodeSize } });
  return source.semanticCells.flatMap((cell, column) => (["left", "right"] as const)
    .filter(side => cell.borders?.[side]?.color?.toUpperCase().includes("FF0000")).map(side => `${column}:${side}`));
}

describe("border sides of right-to-left tables", () => {
  it.each([
    [false, "left", ["0:left"], ["0:left"]],
    [false, "right", ["2:right"], ["2:right"]],
    // Column 2 is drawn leftmost; its outer line is stored as the trailing border.
    [true, "left", ["2:right"], ["2:left"]],
    [true, "right", ["0:left"], ["0:right"]],
    [true, "outside", ["0:left", "2:right"], ["0:right", "2:left"]]
  ] as const)("bidiVisual=%s %s addresses the visible side of the selection", (bidi, preset, stored, drawn) => {
    const editor = createTableEditor(bidi);
    const before = editor.getJSON();
    expect(editor.commands.setWordTableCellBorders({ tablePos: 0, ...row, preset: preset as WordTableCellBorderPreset, border: red })).toBe(true);
    const after = editor.getJSON();
    expect(storedRed(editor.state.doc.firstChild!)).toEqual(stored);
    expect(drawnRed(editor.state.doc.firstChild!)).toEqual(drawn);
    expect(editor.commands.undo()).toBe(true);
    expect(editor.getJSON()).toEqual(before);
    expect(editor.commands.redo()).toBe(true);
    expect(editor.getJSON()).toEqual(after);
    editor.destroy();
  });

  it("writes and clears the shared line on the visible left of one cell", () => {
    const editor = createTableEditor(true);
    const first = { tablePos: 0, ...row, columnSpan: 1, preset: "left" as const };
    editor.commands.setWordTableCellBorders({ ...first, border: red });
    expect(storedRed(editor.state.doc.firstChild!)).toEqual(["0:right", "1:left"]);
    editor.commands.setWordTableCellBorders({ ...first, border: null });
    const cells = editor.state.doc.firstChild!.firstChild!.children;
    expect([cells[0]!.attrs.borders.right.style, cells[1]!.attrs.borders.left.style]).toEqual(["nil", "nil"]);
    expect(cells[0]!.attrs.borders.left).toBeNull();
    editor.destroy();
  });

  it("recolors only the visible outer line the selection touches", () => {
    const editor = createTableEditor(true);
    editor.commands.setWordTableCellBorders({ tablePos: 0, ...row, preset: "none", border: null });
    editor.commands.setWordTableCellBorders({ tablePos: 0, ...row, preset: "left", border: { ...red, color: "0000FF" } });
    expect(editor.commands.setWordTableCellBorderFormat({ tablePos: 0, ...row, format: { color: "FF0000" } })).toBe(true);
    expect(drawnRed(editor.state.doc.firstChild!)).toEqual(["2:left"]);
    editor.destroy();
  });
});
