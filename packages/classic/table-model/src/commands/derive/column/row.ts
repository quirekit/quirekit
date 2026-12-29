import type { Node as PMNode } from "@quirekit/pm";
import {
  readWordTableCellSpan,
  readWordTableRowOffset
} from "../grid/ranges";
import {
  cloneCellWithAttrs,
  cloneRowWithAttrs
} from "../node/clone";
import {
  createEmptyWordTableCellNode,
  getWordTableCommandNodeTypesFromTable
} from "../node/builder";

/**
 * Adds one column to a row.
 *
 * @param tableNode - Source table node used for creating new cells.
 * @param row - Row to update.
 * @param insertColumn - Grid column to insert.
 * @param likeColumn - Adjacent column whose cell width the new cell takes, because Word lays out by the cells.
 * @returns Updated row.
 */
export function addColumnToRow(
  tableNode: PMNode,
  row: PMNode,
  insertColumn: number,
  likeColumn: number
): PMNode {
  const nodeTypes = getWordTableCommandNodeTypesFromTable(tableNode);
  const width = readColumnCellWidth(row, likeColumn);
  const gridBefore = readWordTableRowOffset(row, "gridBefore");
  const gridAfter = readWordTableRowOffset(row, "gridAfter");

  if (insertColumn < gridBefore) {
    return cloneRowWithAttrs(row, { gridBefore: gridBefore + 1 });
  }

  const cells: PMNode[] = [];
  let column = gridBefore;
  let inserted = false;

  for (const cell of row.children) {
    const span = readWordTableCellSpan(cell);
    const endColumn = column + span;

    if (!inserted && insertColumn === column) {
      cells.push(createEmptyWordTableCellNode(nodeTypes, { width }));
      inserted = true;
    }

    if (!inserted && insertColumn > column && insertColumn < endColumn) {
      cells.push(cloneCellWithAttrs(cell, {
        colspan: span + 1,
        gridSpan: span + 1,
        width: spannedWidth(cell.attrs.width, gridColumn(tableNode, likeColumn), 1)
      }));
      inserted = true;
    } else {
      cells.push(cell);
    }

    column = endColumn;
  }

  if (!inserted) {
    if (insertColumn >= column && insertColumn < column + gridAfter) {
      return cloneRowWithAttrs(row, { gridAfter: gridAfter + 1 }, cells);
    }

    cells.push(createEmptyWordTableCellNode(nodeTypes, { width }));
  }

  return cloneRowWithAttrs(row, {}, cells);
}

/**
 * Reads the preferred width of a cell that covers exactly one column.
 *
 * @param row - Row holding the cell.
 * @param columnIndex - Grid column.
 * @returns Declared cell width, or null when the column has no cell of its own here or the cell declares none.
 */
function readColumnCellWidth(row: PMNode, columnIndex: number): unknown {
  let column = readWordTableRowOffset(row, "gridBefore");
  for (const cell of row.children) {
    const span = readWordTableCellSpan(cell);
    if (column === columnIndex && span === 1) return cell.attrs.width ?? null;
    column += span;
  }
  return null;
}

/**
 * Deletes one column from a row.
 *
 * @param tableNode - Source table node used for creating fallback cells.
 * @param row - Row to update.
 * @param deleteColumn - Grid column to delete.
 * @returns Updated row.
 */
export function deleteColumnFromRow(
  tableNode: PMNode,
  row: PMNode,
  deleteColumn: number
): PMNode {
  const nodeTypes = getWordTableCommandNodeTypesFromTable(tableNode);
  const gridBefore = readWordTableRowOffset(row, "gridBefore");
  const gridAfter = readWordTableRowOffset(row, "gridAfter");

  if (deleteColumn < gridBefore) {
    return cloneRowWithAttrs(row, { gridBefore: gridBefore - 1 });
  }

  const cells: PMNode[] = [];
  let column = gridBefore;
  let deleted = false;

  for (const cell of row.children) {
    const span = readWordTableCellSpan(cell);
    const endColumn = column + span;

    if (!deleted && deleteColumn >= column && deleteColumn < endColumn) {
      if (span > 1) {
        cells.push(cloneCellWithAttrs(cell, {
          colspan: span - 1,
          gridSpan: span - 1,
          width: spannedWidth(cell.attrs.width, gridColumn(tableNode, deleteColumn), -1)
        }));
      }

      deleted = true;
    } else {
      cells.push(cell);
    }

    column = endColumn;
  }

  if (!deleted && deleteColumn >= column && deleteColumn < column + gridAfter) {
    return cloneRowWithAttrs(row, { gridAfter: gridAfter - 1 }, cells);
  }

  return cloneRowWithAttrs(
    row,
    {},
    cells.length > 0 ? cells : [createEmptyWordTableCellNode(nodeTypes)]
  );
}

/** @param tableNode - Table. @param column - Grid column. @returns Its grid entry's width. */
function gridColumn(tableNode: PMNode, column: number): unknown {
  const grid = tableNode.attrs.grid as readonly ({ readonly width?: unknown } | null)[] | null | undefined;
  return Array.isArray(grid) ? grid[column]?.width ?? null : null;
}

/**
 * @param width - A spanning cell's width.
 * @param column - Width of the grid column it gains or loses.
 * @param sign - 1 when it gains the column, -1 when it loses it.
 * @returns Its width with the column's, when both are absolute; otherwise as it was.
 */
function spannedWidth(width: unknown, column: unknown, sign: 1 | -1): unknown {
  const own = width as { readonly value?: unknown; readonly unit?: unknown } | null | undefined;
  const added = column as { readonly value?: unknown; readonly unit?: unknown } | null;
  if (own?.unit !== "dxa" || typeof own.value !== "number" || added?.unit !== "dxa" || typeof added.value !== "number") return width ?? null;
  return { ...own, value: Math.max(0, own.value + sign * added.value) };
}

/**
 * Checks whether columns can be moved without splitting spans or offsets.
 *
 * @param tableNode - Source table node.
 * @param width - Canonical table width.
 * @returns Whether every row has explicit unit-span cells for the full width.
 */
export function canMoveColumnsWithoutSplitting(
  tableNode: PMNode,
  width: number
): boolean {
  return tableNode.children.every((row) =>
    readWordTableRowOffset(row, "gridBefore") === 0 &&
    readWordTableRowOffset(row, "gridAfter") === 0 &&
    row.childCount === width &&
    row.children.every((cell) => readWordTableCellSpan(cell) === 1)
  );
}

/**
 * Moves explicit unit-span cells inside one row.
 *
 * @param row - Source row.
 * @param from - First cell index to move.
 * @param to - Last cell index to move, inclusive.
 * @param insertIndex - Insertion index after the moved range has been removed.
 * @returns Updated row.
 */
export function moveColumnsInRow(
  row: PMNode,
  from: number,
  to: number,
  insertIndex: number
): PMNode {
  const cells = [...row.children];
  const movedCells = cells.splice(from, to - from + 1);

  cells.splice(insertIndex, 0, ...movedCells);

  return cloneRowWithAttrs(row, {}, cells);
}
