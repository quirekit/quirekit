import { describe, expect, it } from "vitest";
import { readWordTableEdits } from "@quirekit/classic-revision-contract";
import { captureTransaction, createStepEditor, createTextTable, findTablePos } from "../commands/derive/steps/testing";
import { wordTableRevisionSocket } from "./revision-socket";

describe("Word table revision socket", () => {
  it("registers the rows a command inserts with the steps that insert them", () => {
    const editor = createStepEditor(createTextTable(2, 2));
    const tablePos = findTablePos(editor.state.doc);
    const tr = captureTransaction(editor, () => editor.commands.addWordTableRows({ tablePos, rowIndex: 0, side: "after", count: 2 }));
    expect(readWordTableEdits(tr)).toEqual([{ from: 0, to: tr.steps.length, edit: { kind: "insert", rows: [1, 2] } }]);
    editor.destroy();
  });

  it("registers the rows a command deletes, counted in the table before it", () => {
    const editor = createStepEditor(createTextTable(3, 2));
    const tablePos = findTablePos(editor.state.doc);
    const tr = captureTransaction(editor, () => editor.commands.deleteWordTableRows({ tablePos, from: 1, to: 2 }));
    expect(readWordTableEdits(tr)).toEqual([{ from: 0, to: tr.steps.length, edit: { kind: "delete", rows: [1, 2] } }]);
    editor.destroy();
  });

  it("registers deleting every row as deleting the rows of the table", () => {
    const editor = createStepEditor(createTextTable(2, 2));
    const tablePos = findTablePos(editor.state.doc);
    const tr = captureTransaction(editor, () => editor.commands.deleteWordTableRows({ tablePos, from: 0, to: 1 }));
    expect(readWordTableEdits(tr).map(edit => edit.edit)).toEqual([{ kind: "delete", rows: [0, 1] }]);
    editor.destroy();
  });

  it("marks inserted and deleted rows", () => {
    const editor = createStepEditor(createTextTable(2, 2));
    const table = editor.state.doc.nodeAt(findTablePos(editor.state.doc))!;
    expect(wordTableRevisionSocket.track(table, table, { kind: "insert", rows: [1] })).toEqual({ rows: [{ row: 1, mark: "inserted" }] });
    expect(wordTableRevisionSocket.track(table, table, { kind: "delete", rows: [0, 1] })).toEqual({
      rows: [{ row: 0, mark: "deleted" }, { row: 1, mark: "deleted" }]
    });
    editor.destroy();
  });

  it("reads the grid, the skipped columns and each cell's span and merge", () => {
    const editor = createStepEditor({
      ...createTextTable(2, 2),
      content: [
        { type: "wordTableRow", content: [{ type: "wordTableCell", attrs: { gridSpan: 2, colspan: 2, width: { value: 2400, unit: "dxa" } }, content: [{ type: "paragraph" }] }] },
        { type: "wordTableRow", attrs: { gridBefore: 1 }, content: [{ type: "wordTableCell", attrs: { vMerge: "restart" }, content: [{ type: "paragraph" }] }] }
      ]
    });
    const table = editor.state.doc.nodeAt(findTablePos(editor.state.doc))!;
    expect(wordTableRevisionSocket.read(table)).toEqual({
      grid: [1200, 1200],
      rows: [
        { before: 0, after: 0, cells: [{ cell: 0, shape: { span: 2, width: 2400, merge: "none" } }] },
        { before: 1, after: 0, cells: [{ cell: 0, shape: { span: 1, merge: "restart" } }] }
      ]
    });
    editor.destroy();
  });
});
