import type { Node as PMNode } from "@quirekit/pm";
import {
  createWordTableMap,
} from "../map";
import {
  createMergePlan,
  mergedCells,
} from "./derive/merge/plan";
import {
  isRectInsideMap,
  normalizeMergeRect,
  rectContainsOnlyCells,
} from "./derive/grid/rect";
import { cloneTableWithRows } from "./derive/node/clone";
import { prepareWordTableCommand } from "./repair";
import type {
  MergeWordTableCellsOptions,
  WordTableCommandResult,
} from "./types";
import {
  wordTableCommandFailure,
  wordTableCommandSuccess,
} from "./types";

/**
 * @param tableNode - Source table node.
 * @param options - Merge rectangle options.
 * @returns The cells a merge of the rectangle changes, by row and by place in the row, or null when it cannot merge.
 */
export function wordTableMergedCells(tableNode: PMNode, options: MergeWordTableCellsOptions): { row: number; cell: number }[] | null {
  const map = createWordTableMap(tableNode), requested = normalizeMergeRect(options);
  if (!requested || !isRectInsideMap(map, requested)) return null;
  const rect = map.expandRectToMergedCells(requested);
  return isRectInsideMap(map, rect) && rectContainsOnlyCells(map, rect) ? mergedCells(tableNode, map, rect) : null;
}

/**
 * Merges a rectangular Word table region into one semantic cell.
 *
 * @param tableNode - Source table node.
 * @param options - Merge rectangle options.
 * @returns Command result containing the updated table node.
 */
export function mergeWordTableCells(
  tableNode: PMNode,
  options: MergeWordTableCellsOptions
): WordTableCommandResult<PMNode> {
  const prepared = prepareWordTableCommand(tableNode, options.repair);
  if (!prepared.ok) return prepared;
  const sourceTable = prepared.value.tableNode;
  const map = createWordTableMap(sourceTable);
  const requestedRect = normalizeMergeRect(options);

  if (!requestedRect || !isRectInsideMap(map, requestedRect)) {
    return wordTableCommandFailure("invalid-selection");
  }

  const rect = map.expandRectToMergedCells(requestedRect);

  if (!isRectInsideMap(map, rect) || !rectContainsOnlyCells(map, rect)) {
    return wordTableCommandFailure("unsupported-merge");
  }

  // A region of one semantic cell is already merged; leaving the table as it was lets the command report no change.
  const only = map.cellAt(rect.startRow, rect.startColumn)?.rect;
  if (only !== undefined && only.rowSpan === rect.rowSpan && only.columnSpan === rect.columnSpan) {
    return wordTableCommandSuccess(tableNode);
  }

  const plan = createMergePlan(sourceTable, map, rect);

  if (!plan) {
    return wordTableCommandFailure("invalid-selection");
  }

  return wordTableCommandSuccess(
    cloneTableWithRows(sourceTable, {}, plan.rows),
    prepared.value.repair
  );
}
