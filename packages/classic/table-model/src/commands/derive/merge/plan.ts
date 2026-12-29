import type { Node as PMNode } from "@quirekit/pm";
import {
  type WordTableGridRect,
  type WordTableMap,
} from "../../../map";
import { createEmptyWordTableCellNode } from "../node/builder";
import { cloneRowWithAttrs } from "../node/clone";
import { getWordTableCommandNodeTypesFromTable } from "../node/builder";
import {
  collectAffectedCellKeys,
  collectAffectedExplicitIds,
  collectMergedContent,
  getExplicitCellNode,
  getCellKey,
  sortSemanticCells,
} from "./content";

/** Prepared data for one merge operation. */
export interface MergePlan {
  /** Expanded rectangle that will become one semantic cell. */
  readonly rect: WordTableGridRect;
  /** Replacement rows for the resulting table. */
  readonly rows: readonly PMNode[];
}

/** Internal merge ownership plan. */
interface MergeCellPlan {
  /** Expanded rectangle that will become one semantic cell. */
  readonly rect: WordTableGridRect;
  /** Row/cell keys consumed by the merge. */
  readonly affectedCellKeys: ReadonlySet<string>;
  /** Row/cell key for the merged origin cell. */
  readonly originCellKey: string;
  /** Origin cell node after content and attrs are merged. */
  readonly mergedOriginCell: PMNode;
}

/**
 * Creates replacement rows for a validated merge operation.
 *
 * @param tableNode - Source table node.
 * @param map - Derived table map.
 * @param rect - Expanded merge rectangle.
 * @returns Merge plan, or null when no origin cell exists.
 */
export function createMergePlan(
  tableNode: PMNode,
  map: WordTableMap,
  rect: WordTableGridRect
): MergePlan | null {
  const cellPlan = createMergeCellPlan(tableNode, map, rect);

  if (!cellPlan) {
    return null;
  }

  const nodeTypes = getWordTableCommandNodeTypesFromTable(tableNode);
  const rows = tableNode.children.map((row, rowIndex) => {
    let addedContinuation = false;
    const affected = row.children.filter((_, cellIndex) => cellPlan.affectedCellKeys.has(getCellKey(rowIndex, cellIndex))).length;
    const cells: PMNode[] = [];

    row.children.forEach((cell, cellIndex) => {
      const key = getCellKey(rowIndex, cellIndex);

      if (!cellPlan.affectedCellKeys.has(key)) {
        cells.push(cell);
        return;
      }

      if (key === cellPlan.originCellKey) {
        cells.push(cellPlan.mergedOriginCell);
        return;
      }

      if (rowIndex > cellPlan.rect.startRow && !addedContinuation) {
        const shape = { colspan: cellPlan.rect.columnSpan, gridSpan: cellPlan.rect.columnSpan, rowspan: 1, vMerge: "continue" };
        // The one cell of a row a vertical merge covers stays, emptied to its last paragraph, as Word keeps it (§17.4.84).
        cells.push(affected === 1 ? continuedCell(cell, shape) : createEmptyWordTableCellNode(nodeTypes, shape));
        addedContinuation = true;
      }
    });

    return cloneRowWithAttrs(row, {}, cells);
  });

  return { rect: cellPlan.rect, rows };
}

/**
 * @param tableNode - Source table node.
 * @param map - Derived table map.
 * @param rect - Expanded merge rectangle.
 * @returns The cells a merge changes, by row and by place in the row, or null when it has no origin cell.
 */
export function mergedCells(tableNode: PMNode, map: WordTableMap, rect: WordTableGridRect): { row: number; cell: number }[] | null {
  const plan = createMergeCellPlan(tableNode, map, rect);
  return plan === null ? null : [...plan.affectedCellKeys].map(key => {
    const [row, cell] = key.split(":").map(Number);
    return { row: row!, cell: cell! };
  });
}

/** @param cell - A cell a merge covers. @param shape - Its place in the merge. @returns It emptied to its last paragraph. */
function continuedCell(cell: PMNode, shape: Readonly<Record<string, unknown>>): PMNode {
  const last = cell.lastChild!;
  const empty = last.isTextblock ? last.type.create(last.attrs, null, last.marks) : last.type.createAndFill()!;
  return cell.type.create({ ...cell.attrs, ...shape }, empty, cell.marks);
}

/**
 * Creates the cell ownership portion of a merge plan.
 *
 * @param tableNode - Source table node.
 * @param map - Derived table map.
 * @param rect - Expanded merge rectangle.
 * @returns Merge cell plan, or null when no origin cell exists.
 */
function createMergeCellPlan(
  tableNode: PMNode,
  map: WordTableMap,
  rect: WordTableGridRect
): MergeCellPlan | null {
  const originSemanticCell = map.cellAt(rect.startRow, rect.startColumn);

  if (!originSemanticCell) {
    return null;
  }

  const explicitCellsById = new Map(
    map.explicitCells.map((cell) => [cell.id, cell] as const)
  );
  const semanticCells = sortSemanticCells(map.cellsInRect(rect));
  const affectedExplicitIds = collectAffectedExplicitIds(semanticCells);
  const affectedCellKeys = collectAffectedCellKeys(
    affectedExplicitIds,
    explicitCellsById
  );
  const originExplicitCell = explicitCellsById.get(
    originSemanticCell.originExplicitCellId
  );

  if (!originExplicitCell) {
    return null;
  }

  const originCell = getExplicitCellNode(tableNode, originExplicitCell);
  const mergedContent = collectMergedContent(
    tableNode,
    semanticCells,
    explicitCellsById,
    originSemanticCell.id
  );
  const mergedOriginCell = originCell.type.create({
    ...originCell.attrs,
    colspan: rect.columnSpan,
    gridSpan: rect.columnSpan,
    rowspan: rect.rowSpan,
    vMerge: rect.rowSpan > 1 ? "restart" : null,
  }, mergedContent, originCell.marks);

  return {
    rect,
    affectedCellKeys,
    originCellKey: getCellKey(originExplicitCell.rowIndex, originExplicitCell.cellIndex),
    mergedOriginCell,
  };
}
