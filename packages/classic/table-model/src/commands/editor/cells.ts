import { defineCommand, type AnyCommands } from "@quirekit/core";
import { addWordTableCell, deleteWordTableCell } from "../cell";
import { clearWordTableCellContents } from "../compound";
import {
  clearWordTableCellFormatting,
  setWordTableCellAttrs,
  setWordTableCellBorders,
  setWordTableCellBorderColor,
  setWordTableCellBorderFormat,
  setWordTableCellMargin
} from "../formatting";
import type { WordTableEdit } from "@quirekit/classic-revision-contract";
import type { Node as PMNode } from "@quirekit/pm";
import { createWordTableMap } from "../../map";
import { mergeWordTableCells, wordTableMergedCells } from "../merge";
import { splitWordTableCell } from "../split";
import {
  withSelectedCells,
  withSelectedSingleCell,
  withSelectedTableRect
} from "../derive/editor/selection/options";
import { createTableTransformCommand } from "../derive/editor/transform";
import { selectMergedWordTableCell, selectSplitWordTableCells } from "../derive/editor/selection/after/merge-split";
import type {
  AddWordTableCellCommandOptions,
  ClearWordTableCellContentsCommandOptions,
  ClearWordTableCellFormattingCommandOptions,
  DeleteWordTableCellCommandOptions,
  MergeWordTableCellsCommandOptions,
  SetWordTableCellAttrsCommandOptions,
  SetWordTableCellBordersCommandOptions,
  SetWordTableCellBorderColorCommandOptions,
  SetWordTableCellBorderFormatCommandOptions,
  SetWordTableCellMarginCommandOptions,
  SplitWordTableCellCommandOptions
} from "../types";

/**
 * Creates editor commands owned by the Word table cell family.
 *
 * @returns Editor command map for cell content, structure, and formatting.
 */
export function createWordTableCellEditorCommands(): AnyCommands {
  return {
    clearWordTableCellContents: defineCommand({
      description: "Empties the cells of a rectangle of the table, keeping the rows, columns and cell formatting; use it to clear cells before refilling them.",
      target: "block",
      nodes: ["wordTable"],
      ordinals: ["startRow", "startColumn"],
      params: {
        type: "object",
        required: ["startRow", "startColumn", "rowSpan", "columnSpan"],
        properties: {
          startRow: { type: "integer", minimum: 1, description: "First row, counted from 1." },
          startColumn: { type: "integer", minimum: 1, description: "First grid column, counted from 1." },
          rowSpan: { type: "integer", minimum: 1, description: "Number of rows." },
          columnSpan: { type: "integer", minimum: 1, description: "Number of grid columns." }
        },
        additionalProperties: false
      },
      run: createTableTransformCommand<ClearWordTableCellContentsCommandOptions>(
        clearWordTableCellContents,
        withSelectedCells,
        { preserveSelectionWithinTable: true }
      )
    }),
    addWordTableCell:
      createTableTransformCommand<AddWordTableCellCommandOptions>(
        addWordTableCell,
        undefined,
        { preserveSelectionWithinTable: true, granularity: "minimal", edit: insertedCell }
      ),
    deleteWordTableCell:
      createTableTransformCommand<DeleteWordTableCellCommandOptions>(
        deleteWordTableCell,
        undefined,
        { preserveSelectionWithinTable: true, granularity: "minimal", edit: deletedCell }
      ),
    setWordTableCellAttrs:
      createTableTransformCommand<SetWordTableCellAttrsCommandOptions>(
        setWordTableCellAttrs,
        withSelectedCells,
        { preserveSelectionWithinTable: true, granularity: "minimal" }
      ),
    setWordTableCellMargin:
      createTableTransformCommand<SetWordTableCellMarginCommandOptions>(
        setWordTableCellMargin,
        withSelectedCells,
        { preserveSelectionWithinTable: true, granularity: "minimal" }
      ),
    setWordTableCellBorders:
      createTableTransformCommand<SetWordTableCellBordersCommandOptions>(
        setWordTableCellBorders,
        withSelectedTableRect,
        { preserveSelectionWithinTable: true, granularity: "minimal" }
      ),
    setWordTableCellBorderColor:
      createTableTransformCommand<SetWordTableCellBorderColorCommandOptions>(
        setWordTableCellBorderColor,
        withSelectedTableRect,
        { preserveSelectionWithinTable: true, granularity: "minimal" }
      ),
    setWordTableCellBorderFormat:
      createTableTransformCommand<SetWordTableCellBorderFormatCommandOptions>(
        setWordTableCellBorderFormat,
        withSelectedTableRect,
        { preserveSelectionWithinTable: true, granularity: "minimal" }
      ),
    clearWordTableCellFormatting:
      createTableTransformCommand<ClearWordTableCellFormattingCommandOptions>(
        clearWordTableCellFormatting,
        withSelectedCells,
        { preserveSelectionWithinTable: true, granularity: "minimal" }
      ),
    mergeWordTableCells:
      createTableTransformCommand<MergeWordTableCellsCommandOptions>(
        mergeWordTableCells,
        withSelectedTableRect,
        { unchangedDoesNotApply: true, resolveSelectionAfterTransform: selectMergedWordTableCell, granularity: "minimal", edit: mergedEdit }
      ),
    splitWordTableCell:
      createTableTransformCommand<SplitWordTableCellCommandOptions>(
        splitWordTableCell,
        withSelectedSingleCell,
        { unchangedDoesNotApply: true, resolveSelectionAfterTransform: selectSplitWordTableCells, edit: splitEdit }
      )
  };
}

/** @param options - Cell insertion. @param previous - Table before it. @returns The new cell, counted in the table after it (§17.13.5.5). */
function insertedCell(options: AddWordTableCellCommandOptions, previous: PMNode): WordTableEdit | null {
  const row = previous.maybeChild(options.rowIndex);
  if (row === null) return null;
  const cell = options.cellIndex ?? (options.side === "before" ? 0 : row.childCount);
  return { kind: "insert", cells: [{ row: options.rowIndex, cell }] };
}

/** @param options - Cell deletion. @returns The cell, counted in the table before it (§17.13.5.6). */
function deletedCell(options: DeleteWordTableCellCommandOptions): WordTableEdit {
  return { kind: "delete", cells: [{ row: options.rowIndex, cell: options.cellIndex }] };
}

/**
 * A vertical merge keeps its cells and records how each one's merge changes (§17.13.5.3); the table socket finds no place
 * in the standard for any other merge, which takes effect with a notice.
 */
function mergedEdit(options: MergeWordTableCellsCommandOptions, previous: PMNode): WordTableEdit | null {
  const cells = wordTableMergedCells(previous, options);
  return cells === null ? null : { kind: "merge", cells };
}

/** A split has no place in the standard and takes effect with a notice. */
function splitEdit(options: SplitWordTableCellCommandOptions, previous: PMNode): WordTableEdit | null {
  const map = createWordTableMap(previous), at = map.cellAt(options.rowIndex, options.columnIndex);
  const cell = at == null ? undefined : map.explicitCells.find(each => each.id === at.originExplicitCellId);
  return cell === undefined ? null : { kind: "split", cells: [{ row: cell.rowIndex, cell: cell.cellIndex }] };
}
