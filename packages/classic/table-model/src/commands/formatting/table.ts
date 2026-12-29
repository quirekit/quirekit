import type { Node as PMNode } from "@quirekit/pm";
import { createWordTableMap } from "../../map";
import { resizeTableColumn } from "../derive/distribution/resize";
import type { WordTableMeasuredSizing } from "../derive/distribution/types";
import { cloneRowWithAttrs, cloneTableWithRows } from "../derive/node/clone";
import type {
  SetWordTableAttrsOptions,
  SetWordTableColumnWidthOptions,
  WordTableCommandResult
} from "../types";
import {
  wordTableCommandFailure,
  wordTableCommandSuccess
} from "../types";

/**
 * Updates attrs on a Word table node without changing table topology.
 * Aligning the whole table also drops row alignment overrides, which Word
 * would otherwise keep applying to those rows.
 *
 * @param tableNode - Source table node.
 * @param options - Table attr update options.
 * @returns Command result containing the updated table node.
 */
export function setWordTableAttrs(
  tableNode: PMNode,
  options: SetWordTableAttrsOptions
): WordTableCommandResult<PMNode> {
  const rows = options.attrs.alignment === undefined
    ? tableNode.children
    : tableNode.children.map(row => (
      row.attrs.alignment == null ? row : cloneRowWithAttrs(row, { alignment: null })
    ));
  return wordTableCommandSuccess(
    cloneTableWithRows(tableNode, options.attrs, rows)
  );
}

/**
 * Sets one column's width in the grid and in the cells that Word reads it from.
 *
 * @param tableNode - Source table node.
 * @param options - Column width update options.
 * @param sizing - Laid-out widths of this exact table, when it is on screen.
 * @returns Command result containing the updated table node.
 */
export function setWordTableColumnWidth(
  tableNode: PMNode,
  options: SetWordTableColumnWidthOptions,
  sizing: WordTableMeasuredSizing | null = null
): WordTableCommandResult<PMNode> {
  const map = createWordTableMap(tableNode);

  if (options.columnIndex < 0 || options.columnIndex >= map.width) {
    return wordTableCommandFailure("invalid-selection");
  }

  return resizeTableColumn(tableNode, map.width, options, sizing);
}
