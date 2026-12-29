import { Selection } from "@quirekit/pm";
import { describe, expect, it } from "vitest";
import { captureTransaction, createStepEditor, createTextTable, findTablePos } from "../commands/derive/steps/testing";
import { createWordTableMap } from "../map";
import { wordTableColumnSelectionCells } from "./columns";
import { WordTableSelection } from "./selection";

/**
 * Selects a year across a full-width group caption.
 * @param column - Logical column, including the first column with the caption's origin.
 * @returns Undoable editor and exact initial selection.
 */
function groupedColumn(column = 1) {
  const editor = createStepEditor(createTextTable(3, 3, {
    "1:0": { attrs: { gridSpan: 3, colspan: 3 } }, "1:1": null, "1:2": null
  }));
  const doc = editor.state.doc;
  const tablePos = findTablePos(doc);
  const map = createWordTableMap(doc.nodeAt(tablePos)!);
  const options = {
    tablePos, mode: "column" as const,
    anchorCellPos: map.positionAt(0, column)!, headCellPos: map.positionAt(2, column)!
  };
  const tr = captureTransaction(editor, () => editor.commands.setWordTableSelection(options));
  expect(tr.docChanged).toBe(false);
  return { editor, tablePos, doc, options, selection: tr.selection as WordTableSelection };
}

describe("column selection across a merged heading", () => {
  it("keeps a vertical merge between two shared rows and edits its continuation once", () => {
    const editor = createStepEditor(createTextTable(4, 2, {
      "0:0": { attrs: { gridSpan: 2, colspan: 2 } }, "0:1": null,
      "1:1": { attrs: { vMerge: "restart", rowspan: 2 } },
      "2:1": { attrs: { vMerge: "continue" }, empty: true },
      "3:0": { attrs: { gridSpan: 2, colspan: 2 } }, "3:1": null
    }));
    try {
      const doc = editor.state.doc;
      const tablePos = findTablePos(doc);
      const table = doc.nodeAt(tablePos)!;
      const column = wordTableColumnSelectionCells(createWordTableMap(table), 1);
      expect(column).toHaveLength(1);
      const pos = column[0]!.originCellPos;
      expect(editor.commands.setWordTableSelection({
        tablePos, mode: "column", anchorCellPos: pos, headCellPos: pos
      })).toBe(true);
      const selected = editor.state.pm.selection as WordTableSelection;
      expect(selected.rect).toEqual({ startRow: 0, rowSpan: 4, startColumn: 1, columnSpan: 1 });
      expect(selected.serializeClipboard().plainText).toBe("\nR1C1\n\n");
      const margin = { unit: "dxa", value: 120 } as const;
      expect(editor.commands.setWordTableCellMargin({ ...selected.rect, side: "right", margin })).toBe(true);
      const result = editor.state.doc.nodeAt(tablePos)!;
      for (const row of [1, 2]) expect(result.child(row).child(1).attrs.cellMargins.right).toEqual(margin);
      for (const row of [0, 3]) expect(result.child(row).eq(table.child(row))).toBe(true);
    } finally {
      editor.destroy();
    }
  });

  it.each([0, 1, 2])("keeps column %i through mapping, copy and Delete", column => {
    const { editor, tablePos, doc, options, selection } = groupedColumn(column);
    try {
      expect(selection.rect).toEqual({ startColumn: column, columnSpan: 1, startRow: 0, rowSpan: 3 });
      expect(selection.cells.map(cell => cell.rect.startRow)).toEqual([0, 2]);
      expect(selection.ranges).toHaveLength(2);
      expect(Selection.fromJSON(doc, selection.toJSON()).eq(selection)).toBe(true);
      expect(selection.getBookmark().resolve(doc).eq(selection)).toBe(true);
      const copy = selection.serializeClipboard();
      expect(copy.plainText).toBe(`R0C${column}\n\nR2C${column}`);
      for (const slice of [copy.slice, copy.htmlSlice]) {
        const table = slice.content.firstChild!;
        expect(createWordTableMap(table)).toMatchObject({ width: 1, height: 3, diagnostics: [] });
        expect(table.child(1).textContent).toBe("");
      }
      const tr = editor.state.pm.tr.deleteSelection();
      expect(tr.steps).toHaveLength(2);
      const table = tr.doc.nodeAt(tablePos)!;
      expect(table.child(1).textContent).toBe("R1C0");
      expect(table.child(0).child(column).textContent).toBe("");
      expect(table.child(2).child((column + 1) % 3).textContent).not.toBe("");
      expect(WordTableSelection.create(doc, { ...options, mode: "cell" }).rect.columnSpan).toBe(3);
    } finally {
      editor.destroy();
    }
  });

  it("applies toolbar actions only to the highlighted cells, with undo", () => {
    const { editor, doc, tablePos, selection } = groupedColumn();
    try {
      const range = { tablePos, ...selection.rect };
      expect(editor.can().mergeWordTableCells(range)).toBe(false);
      expect(editor.can().setWordTableCellBorderColor({ ...range, color: "12AB34" })).toBe(false);
      expect(editor.commands.mergeWordTableCells({})).toBe(false);
      expect(editor.state.doc).toBe(doc);
      captureTransaction(editor, () => editor.commands.setWordTableCellAttrs({
        ...range, attrs: { backgroundColor: "12AB34" }
      }));
      const table = editor.state.doc.nodeAt(tablePos)!;
      expect(table.child(0).child(1).attrs.backgroundColor).toBe("12AB34");
      expect(table.child(2).child(1).attrs.backgroundColor).toBe("12AB34");
      expect(table.child(1).eq(doc.nodeAt(tablePos)!.child(1))).toBe(true);
      expect(table.child(0).child(0).attrs.backgroundColor).toBeNull();
      expect(editor.commands.undo()).toBe(true);
      expect(editor.state.pm.selection.eq(selection)).toBe(true);
      expect(editor.commands.clearWordTableCellContents(range)).toBe(true);
      expect(editor.state.doc.nodeAt(tablePos)!.textContent).toBe("R0C0R0C2R1C0R2C0R2C2");
      expect(editor.commands.undo()).toBe(true);
      expect(editor.state.doc.eq(doc)).toBe(true);
    } finally {
      editor.destroy();
    }
  });

  it("deletes just the chosen grid column and narrows the shared heading", () => {
    const { editor, doc, tablePos } = groupedColumn();
    try {
      expect(editor.commands.deleteWordTableColumns({})).toBe(true);
      const table = editor.state.doc.nodeAt(tablePos)!;
      expect(createWordTableMap(table)).toMatchObject({ width: 2, diagnostics: [] });
      expect(table.child(1).child(0).attrs.gridSpan).toBe(2);
      expect(table.textContent).toBe("R0C0R0C2R1C0R2C0R2C2");
      expect(editor.commands.undo()).toBe(true);
      expect(editor.state.doc.eq(doc)).toBe(true);
    } finally {
      editor.destroy();
    }
  });
});
