import { defineCommand, type AnyCommands } from "@quirekit/core";
import { addWordTableColumns } from "../compound";
import {
  addWordTableColumn,
  deleteWordTableColumns,
  moveWordTableColumns
} from "../column";
import { selectInsertedWordTableColumn } from "../derive/editor/selection/after/insert";
import { selectMovedWordTableColumns } from "../derive/editor/selection/after/move";
import { withSelectedColumnRange } from "../derive/editor/selection/options";
import { createTableTransformCommand } from "../derive/editor/transform";
import { createWordTableAutoFitCommand, createWordTableColumnWidthCommand, createWordTableDistributionCommand } from "./distribution";
import type { WordTableCellAt, WordTableEdit } from "@quirekit/classic-revision-contract";
import type { Node as PMNode } from "@quirekit/pm";
import { readWordTableGrid } from "../../schema/revision-socket";
import type {
  AddWordTableColumnCommandOptions,
  AddWordTableColumnsCommandOptions,
  DeleteWordTableColumnsCommandOptions,
  MoveWordTableColumnsCommandOptions
} from "../types";

/**
 * Creates editor commands owned by the Word table column family.
 *
 * @returns Editor command map for grid-column operations.
 */
export function createWordTableColumnEditorCommands(): AnyCommands {
  return {
    addWordTableColumn:
      createTableTransformCommand<AddWordTableColumnCommandOptions>(
        addWordTableColumn,
        undefined,
        { resolveSelectionAfterTransform: selectInsertedWordTableColumn, granularity: "minimal", edit: insertedColumnCells }
      ),
    addWordTableColumns:
      createTableTransformCommand<AddWordTableColumnsCommandOptions>(
        addWordTableColumns,
        undefined,
        { resolveSelectionAfterTransform: selectInsertedWordTableColumn, granularity: "minimal", edit: insertedColumnCells }
      ),
    deleteWordTableColumns:
      createTableTransformCommand<DeleteWordTableColumnsCommandOptions>(
        deleteWordTableColumns,
        withSelectedColumnRange,
        { granularity: "minimal", edit: deletedColumnCells }
      ),
    moveWordTableColumns: defineCommand({
      description: "Moves a range of grid columns of the table, with their content and widths, before another column or to the end.",
      target: "block",
      nodes: ["wordTable"],
      ordinals: ["from", "to", "targetIndex"],
      params: {
        type: "object",
        required: ["from", "targetIndex"],
        properties: {
          from: { type: "integer", minimum: 1, description: "First column to move, counted from 1." },
          to: { type: "integer", minimum: 1, description: "Last column to move, inclusive; default from." },
          targetIndex: { type: "integer", minimum: 1, description: "Move before this column of the current table, counted from 1; the column count plus 1 moves to the end." }
        },
        additionalProperties: false
      },
      run: createTableTransformCommand<MoveWordTableColumnsCommandOptions>(
        moveWordTableColumns,
        undefined,
        { resolveSelectionAfterTransform: selectMovedWordTableColumns }
      )
    }),
    distributeWordTableColumns: createWordTableDistributionCommand("column"),
    autoFitWordTable: createWordTableAutoFitCommand(),
    setWordTableColumnWidth: createWordTableColumnWidthCommand()
  };
}

/**
 * @param options - Column insertion.
 * @param previous - Table before it.
 * @returns The cell each row gets at the new grid columns, counted in the table after it; a row whose spanning cell the
 *   columns fall inside gets none, as that cell grows instead.
 */
function insertedColumnCells(options: AddWordTableColumnCommandOptions | AddWordTableColumnsCommandOptions, previous: PMNode): WordTableEdit {
  const boundary = options.side === "before" ? options.columnIndex : options.columnIndex + 1;
  const count = "count" in options ? options.count : 1;
  const cells: WordTableCellAt[] = [];
  readWordTableGrid(previous).rows.forEach((row, index) => {
    let start = row.before, at: number | null = start === boundary ? 0 : null;
    row.cells.forEach((cell, position) => {
      start += cell.shape.span;
      if (start === boundary) at = position + 1;
    });
    if (at !== null) for (let offset = 0; offset < count; offset++) cells.push({ row: index, cell: at + offset });
  });
  return { kind: "insert", cells };
}

/**
 * @param options - Column deletion.
 * @param previous - Table before it.
 * @returns The cells it takes away, counted in the table before it, or null when there are none and it only narrows cells
 *   that span past the columns, which then takes effect. A spanning cell keeps its span until the deletion is decided.
 */
function deletedColumnCells(options: DeleteWordTableColumnsCommandOptions, previous: PMNode): WordTableEdit | null {
  const to = options.to ?? options.from;
  const cells: WordTableCellAt[] = [];
  readWordTableGrid(previous).rows.forEach((row, index) => {
    let start = row.before;
    row.cells.forEach((cell, position) => {
      const end = start + cell.shape.span - 1;
      if (start >= options.from && end <= to) cells.push({ row: index, cell: position });
      start = end + 1;
    });
  });
  return cells.length === 0 ? null : { kind: "delete", cells };
}
