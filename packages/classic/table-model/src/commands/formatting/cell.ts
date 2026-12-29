import type { Node as PMNode } from "@quirekit/pm";
import { createWordTableMap } from "../../map";
import { resolveCellTargets } from "../derive/grid/cell-targets";
import {
  cloneCellWithAttrs,
  cloneRowWithAttrs,
  cloneTableWithRows
} from "../derive/node/clone";
import { prepareWordTableCommand } from "../repair";
import type {
  ClearWordTableCellFormattingOptions,
  SetWordTableCellAttrsOptions,
  WordTableCommandResult
} from "../types";
import {
  wordTableCommandFailure,
  wordTableCommandSuccess
} from "../types";

const clearCellFormattingAttrs = {
  borders: null,
  shading: null,
  backgroundColor: null,
  noWrap: null,
  cellMargins: null,
  textDirection: null,
  fitText: null,
  verticalAlign: null,
  hideMark: null,
  conditionalStyle: null
} as const;

/**
 * Updates cell attrs across a Word table grid rectangle.
 *
 * A column selection skips shared cells. Ordinary rectangles expand over merges.
 *
 * @param tableNode - Source table node.
 * @param options - Cell formatting options.
 * @returns Command result containing the updated table node.
 */
export function setWordTableCellAttrs(
  tableNode: PMNode,
  options: SetWordTableCellAttrsOptions
): WordTableCommandResult<PMNode> {
  const prepared = prepareWordTableCommand(tableNode, options.repair);
  if (!prepared.ok) return prepared;
  const sourceTable = prepared.value.tableNode;
  const targetKeys = resolveCellTargets(createWordTableMap(sourceTable), options);
  if (!targetKeys) return wordTableCommandFailure("invalid-selection");

  const rows = sourceTable.children.map((row, rowIndex) => {
    const cells = row.children.map((cell, cellIndex) =>
      targetKeys.has(`${rowIndex}:${cellIndex}`)
        ? cloneCellWithAttrs(cell, options.attrs)
        : cell
    );

    return cloneRowWithAttrs(row, {}, cells);
  });

  return wordTableCommandSuccess(
    cloneTableWithRows(sourceTable, {}, rows),
    prepared.value.repair
  );
}

/**
 * Clears direct cell styling attrs across a Word table grid rectangle.
 *
 * Structural attrs such as `gridSpan`, `rowspan`, `vMerge`, and `hMerge` are
 * intentionally preserved so clear-formatting does not change table topology.
 *
 * @param tableNode - Source table node.
 * @param options - Clear-formatting rectangle options.
 * @returns Command result containing the updated table node.
 */
export function clearWordTableCellFormatting(
  tableNode: PMNode,
  options: ClearWordTableCellFormattingOptions
): WordTableCommandResult<PMNode> {
  return setWordTableCellAttrs(tableNode, {
    ...options,
    attrs: clearCellFormattingAttrs
  });
}
