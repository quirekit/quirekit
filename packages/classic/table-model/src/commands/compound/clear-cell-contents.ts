import type { Node as PMNode } from "@quirekit/pm";
import { createWordTableMap } from "../../map";
import { resolveCellTargets } from "../derive/grid/cell-targets";
import {
  cloneRowWithAttrs,
  cloneTableWithRows
} from "../derive/node/clone";
import { prepareWordTableCommand } from "../repair";
import type {
  ClearWordTableCellContentsOptions,
  WordTableCommandResult
} from "../types";
import {
  wordTableCommandFailure,
  wordTableCommandSuccess
} from "../types";

/**
 * Clears selected semantic cell bodies without changing table topology or attrs.
 *
 * Column selections skip shared headings. Each selected cell and its explicit
 * continuations receive one empty paragraph without changing their attributes.
 *
 * @param tableNode - Source table node.
 * @param options - Cell-content clearing options.
 * @returns Command result containing the updated or unchanged table node.
 */
export function clearWordTableCellContents(
  tableNode: PMNode,
  options: ClearWordTableCellContentsOptions
): WordTableCommandResult<PMNode> {
  const prepared = prepareWordTableCommand(tableNode, options.repair);
  if (!prepared.ok) return prepared;

  const sourceTable = prepared.value.tableNode;
  const targetKeys = resolveCellTargets(createWordTableMap(sourceTable), options);
  if (!targetKeys) return wordTableCommandFailure("invalid-selection");

  const paragraph = sourceTable.type.schema.nodes.paragraph?.createAndFill();
  if (!paragraph) {
    return wordTableCommandFailure("invalid-content");
  }

  let changed = false;
  const rows = sourceTable.children.map((row, rowIndex) => {
    const cells = row.children.map((cell, cellIndex) => {
      if (!targetKeys.has(`${rowIndex}:${cellIndex}`)) return cell;
      if (cell.childCount === 1 && cell.firstChild?.eq(paragraph)) return cell;

      changed = true;
      return cell.type.create(cell.attrs, paragraph, cell.marks);
    });

    return cells.every((cell, index) => cell === row.child(index))
      ? row
      : cloneRowWithAttrs(row, {}, cells);
  });

  return wordTableCommandSuccess(
    changed
      ? cloneTableWithRows(sourceTable, {}, rows)
      : prepared.value.repair
        ? sourceTable
        : tableNode,
    prepared.value.repair
  );
}
