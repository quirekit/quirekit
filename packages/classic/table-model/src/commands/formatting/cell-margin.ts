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
  SetWordTableCellMarginOptions,
  WordTableCommandResult
} from "../types";
import {
  wordTableCommandFailure,
  wordTableCommandSuccess
} from "../types";
import type { WordTableCellMargins } from "../../types";

const emptyMargins: WordTableCellMargins = {
  top: null,
  right: null,
  bottom: null,
  left: null
};

/**
 * Updates one margin side while preserving every covered cell's peer margins.
 *
 * @param tableNode - Source table node.
 * @param options - Exact semantic rectangle, side, value, and repair policy.
 * @returns Command result containing the updated table node.
 */
export function setWordTableCellMargin(
  tableNode: PMNode,
  options: SetWordTableCellMarginOptions
): WordTableCommandResult<PMNode> {
  const prepared = prepareWordTableCommand(tableNode, options.repair);
  if (!prepared.ok) return prepared;
  const sourceTable = prepared.value.tableNode;
  const targetKeys = resolveCellTargets(createWordTableMap(sourceTable), options);
  if (!targetKeys) return wordTableCommandFailure("invalid-selection");

  const rows = sourceTable.children.map((row, rowIndex) => {
    const cells = row.children.map((cell, cellIndex) => {
      if (!targetKeys.has(`${rowIndex}:${cellIndex}`)) return cell;
      const current = isMargins(cell.attrs.cellMargins)
        ? cell.attrs.cellMargins
        : emptyMargins;
      return cloneCellWithAttrs(cell, {
        cellMargins: { ...current, [options.side]: options.margin }
      });
    });
    return cloneRowWithAttrs(row, {}, cells);
  });
  return wordTableCommandSuccess(
    cloneTableWithRows(sourceTable, {}, rows),
    prepared.value.repair
  );
}

/** @param value - Candidate margin record. @returns Whether it is usable. */
function isMargins(value: unknown): value is WordTableCellMargins {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
