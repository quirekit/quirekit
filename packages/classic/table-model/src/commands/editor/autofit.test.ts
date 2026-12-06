import { createEditor } from "@quirekit/core";
import { UndoRedo } from "@quirekit/extensions";
import { describe, expect, it } from "vitest";
import { WordTableExtensions } from "../../schema";

/** @returns A 2×3 table whose second row merges the last two columns, with retained geometry. */
function fixture() {
  const cell = (gridSpan = 1) => ({ type: "wordTableCell", attrs: { gridSpan, colspan: gridSpan, width: { value: 1000, unit: "dxa" } }, content: [{ type: "paragraph" }] });
  const editor = createEditor({
    extensions: [...WordTableExtensions, UndoRedo],
    content: { type: "doc", content: [{ type: "wordTable", attrs: { width: { value: 3000, unit: "dxa" }, tableIndent: { value: 200, unit: "dxa" } },
      content: [{ type: "wordTableRow", content: [cell(), cell(), cell()] }, { type: "wordTableRow", content: [cell(), cell(2)] }] }] }
  });
  const sourceDocument = editor.state.doc;
  Object.assign(editor.view, { getTableChrome: () => ({ tablePos: 0, sourceDocument,
    sizing: { width: 400, columnWidths: [100, 100, 200], rowHeights: [20, 20], cellMinimumHeights: [] } }) });
  return editor;
}

/** @param editor - Editor. @returns Table attrs and every cell's preferred width. */
function read(editor: ReturnType<typeof fixture>) {
  const table = editor.state.doc.child(0);
  const cells: unknown[] = [];
  table.forEach(row => row.forEach(cell => cells.push(cell.attrs.width)));
  return { table: table.attrs, cells };
}

describe("autoFitWordTable", () => {
  it("fits the contents with automatic table and cell widths", () => {
    const editor = fixture();
    expect(editor.commands.autoFitWordTable({ tablePos: 0, behavior: "content" })).toBe(true);
    const { table, cells } = read(editor);
    expect(table.width).toEqual({ value: 0, unit: "auto" });
    expect(table.tableLayout).toBeNull();
    expect(cells).toEqual(Array(5).fill({ value: 0, unit: "auto" }));
    const fitted = editor.state.doc;
    editor.commands.autoFitWordTable({ tablePos: 0, behavior: "content" });
    expect(editor.state.doc).toBe(fitted);
    editor.destroy();
  });

  it("fits the window with a full-width table and cells in percent of the current widths, each row summing to 100%", () => {
    const editor = fixture();
    expect(editor.commands.autoFitWordTable({ tablePos: 0, behavior: "window" })).toBe(true);
    const { table, cells } = read(editor);
    expect(table.width).toEqual({ value: 5000, unit: "pct" });
    expect(table.tableIndent).toBeNull();
    expect(cells.map(width => (width as { value: number }).value)).toEqual([1250, 1250, 2500, 1250, 3750]);
    editor.destroy();
  });

  it("fixes the current widths and undoes in one step", () => {
    const editor = fixture();
    expect(editor.commands.autoFitWordTable({ tablePos: 0, behavior: "fixed" })).toBe(true);
    const { table, cells } = read(editor);
    expect(table.tableLayout).toBe("fixed");
    expect(table.width).toEqual({ value: 0, unit: "auto" });
    expect((table.grid as Array<{ width: { value: number } }>).map(column => column.width.value)).toEqual([1500, 1500, 3000]);
    expect(cells.map(width => (width as { value: number }).value)).toEqual([1500, 1500, 3000, 1500, 4500]);
    expect(editor.commands.undo()).toBe(true);
    expect(read(editor).table.tableLayout).toBeNull();
    editor.destroy();
  });

  it("refuses unknown presets and missing layout", () => {
    const editor = fixture();
    expect(editor.commands.autoFitWordTable({ tablePos: 0, behavior: "page" as never })).toBe(false);
    Object.assign(editor.view, { getTableChrome: () => null });
    expect(editor.commands.autoFitWordTable({ tablePos: 0, behavior: "fixed" })).toBe(false);
    expect(editor.commands.autoFitWordTable({ tablePos: 0, behavior: "content" })).toBe(true);
    editor.destroy();
  });
});

describe("autoFitWordTable percentages", () => {
  it("rounds Word's thirds to 1667, 1667 and 1666", () => {
    const editor = fixture();
    Object.assign(editor.view, { getTableChrome: () => ({ tablePos: 0, sourceDocument: editor.state.doc,
      sizing: { width: 601, columnWidths: [200.4, 200.4, 200.27], rowHeights: [20, 20], cellMinimumHeights: [] } }) });
    expect(editor.commands.autoFitWordTable({ tablePos: 0, behavior: "window" })).toBe(true);
    const first: number[] = [];
    editor.state.doc.child(0).child(0).forEach(cell => first.push(cell.attrs.width.value));
    expect(first).toEqual([1667, 1667, 1666]);
    editor.destroy();
  });
});
