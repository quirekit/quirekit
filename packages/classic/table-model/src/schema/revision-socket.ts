import {
  WORD_TABLE_FORMER_HOLDERS,
  type WordTableCellShape,
  type WordTableChange,
  type WordTableEdit,
  type WordTableGrid,
  type WordRevisionTableSocket
} from "@quirekit/classic-revision-contract";
import type { Node } from "@quirekit/pm";
import { cloneCellWithAttrs, cloneRowWithAttrs, cloneTableWithRows } from "../commands/derive/node/clone";
import { repairWordTableVerticalMerges } from "../commands/repair/vertical";

/**
 * Converts Word tables to and from the standard grid; rows and cells inserted or deleted are marked whole (§17.13.5.18,
 * .14, .5, .6).
 */
export const wordTableRevisionSocket: WordRevisionTableSocket = {
  nodes: { table: "wordTable", row: "wordTableRow", cell: "wordTableCell" },
  track: trackWordTableEdit,
  read: readWordTableGrid,
  write: writeWordTableGrid
};

/** Cell attribute the revision extension keeps a cell's former vertical merge in. */
const WORD_TABLE_CELL_MERGE_HOLDER = "wordTableCellMergeRevision";

/** Cell attributes a column insertion changes on a cell it widens, which keep their former value. */
const SHAPE_ATTRIBUTES = ["gridSpan", "colspan", "width"] as const;

/**
 * @param before - Table before the operation.
 * @param after - Table after it.
 * @param edit - What it did.
 * @returns The rows or cells it marks, with the cells an insertion widens and the grid then; null for operations still
 *   taking effect untracked.
 */
function trackWordTableEdit(before: Node, after: Node, edit: WordTableEdit): WordTableChange | null {
  if ("rows" in edit) return { rows: edit.rows.map(row => ({ row, mark: edit.kind === "insert" ? "inserted" as const : "deleted" as const })) };
  if (edit.kind === "merge") return mergedCells(before, after, edit.cells);
  if (edit.kind !== "insert" && edit.kind !== "delete") return null;
  const mark = edit.kind === "insert" ? "inserted" as const : "deleted" as const;
  const reshaped = edit.kind === "insert" ? reshapedCells(before, after, edit.cells) : [];
  return {
    cells: [...edit.cells.map(cell => ({ ...cell, mark })), ...reshaped],
    ...(reshaped.length > 0 ? { formerGrid: { grid: before.attrs.grid } } : {})
  };
}

/**
 * Cells a column insertion widens, such as a merged cell the column goes through; their width goes with the span. Other
 * widths take effect with the insertion's own decision. Cells are counted in the table after it.
 */
function reshapedCells(before: Node, after: Node, inserted: readonly { row: number; cell: number }[]) {
  return after.children.flatMap((row, index) => {
    const own = new Set(inserted.filter(cell => cell.row === index).map(cell => cell.cell));
    const kept = row.children.map((_, at) => at).filter(at => !own.has(at));
    return kept.flatMap((at, order) => {
      const was = before.maybeChild(index)?.maybeChild(order), now = row.child(at);
      if (was === null || was === undefined || count(was.attrs.gridSpan) === count(now.attrs.gridSpan)) return [];
      const values = (node: Node) => Object.fromEntries(SHAPE_ATTRIBUTES.map(name => [name, node.attrs[name] ?? null]));
      return [{ row: index, cell: at, attrs: values(now), former: values(was) }];
    });
  });
}

/**
 * A vertical merge keeps each cell and changes only its merge, which its record keeps (§17.13.5.3); a merge that changes
 * a span or the rows has no place in the standard.
 *
 * @returns The cells whose merge changes, or null.
 */
function mergedCells(before: Node, after: Node, cells: readonly { row: number; cell: number }[]): WordTableChange | null {
  if (before.childCount !== after.childCount) return null;
  const changed = [];
  for (const { row, cell } of cells) {
    const was = before.maybeChild(row)?.maybeChild(cell), now = after.maybeChild(row)?.maybeChild(cell);
    if (was == null || now == null || before.child(row).childCount !== after.child(row).childCount) return null;
    const [from, to] = [cellShape(was.attrs), cellShape(now.attrs)];
    if (from.span !== to.span) return null;
    if (from.merge !== to.merge) changed.push({ row, cell, attrs: { vMerge: now.attrs.vMerge ?? null }, formerMerge: from.merge });
  }
  return changed.length === 0 ? null : { cells: changed };
}

/** @param table - Table node. @returns Its grid now, and before the revisions its records keep. */
export function readWordTableGrid(table: Node): WordTableGrid {
  const rows = Array.from({ length: table.childCount }, (_, index) => {
    const row = table.child(index), formerRow = formerValues(row, WORD_TABLE_FORMER_HOLDERS.row), skipped = { ...row.attrs, ...formerRow };
    return {
      before: count(row.attrs.gridBefore),
      after: count(row.attrs.gridAfter),
      ...(formerRow === null ? {} : { former: { before: count(skipped.gridBefore), after: count(skipped.gridAfter) } }),
      cells: Array.from({ length: row.childCount }, (_, cell) => {
        const node = row.child(cell), former = formerValues(node, WORD_TABLE_FORMER_HOLDERS.cell), merge = formerValues(node, WORD_TABLE_CELL_MERGE_HOLDER);
        return {
          cell, shape: cellShape(node.attrs),
          ...(former === null ? {} : { former: cellShape({ ...node.attrs, ...former }) }),
          ...(merge === null ? {} : { formerMerge: cellShape({ vMerge: merge.vMerge }).merge })
        };
      })
    };
  });
  const former = formerValues(table, WORD_TABLE_FORMER_HOLDERS.grid);
  return { grid: gridWidths(table.attrs.grid), ...(former === null ? {} : { former: { grid: gridWidths(former.grid) } }), rows };
}

/** @param node - A table, row or cell. @param holder - Attribute of its record. @returns The former values the record keeps. */
function formerValues(node: Node, holder: string): Readonly<Record<string, unknown>> | null {
  const before = (node.attrs[holder] as { before?: unknown } | null | undefined)?.before;
  return before !== null && typeof before === "object" ? before as Readonly<Record<string, unknown>> : null;
}

/**
 * Writes a table back as the standard rearranged it: column widths, the columns skipped around each row, and each cell's
 * span and vertical merge, with the merge projection the editor derives from them.
 *
 * @param table - Table node, with only the rows and cells that stay.
 * @param layout - Its rearranged grid, row by row and by cell index.
 * @returns The attributes of the table, every row and every cell.
 */
function writeWordTableGrid(table: Node, layout: WordTableGrid): WordTableChange {
  const rows = table.children.map((row, index) => {
    const placed = layout.rows[index];
    if (placed === undefined) return row;
    const cells = row.children.map((cell, at) => {
      const shape = placed.cells.find(entry => entry.cell === at)?.shape;
      if (shape === undefined) return cell;
      // A cell laid out as continued is emptied next (`clear`): its content must not break the merge.
      const attrs = { ...cell.attrs, ...shapeAttrs(shape) };
      return (shape.merge === "continue" ? cell.type.createAndFill(attrs) : null) ?? cloneCellWithAttrs(cell, attrs);
    });
    return cloneRowWithAttrs(row, { gridBefore: placed.before, gridAfter: placed.after }, cells);
  });
  const grid = layout.grid.map(width => ({ width: width > 0 ? { value: width, unit: "dxa" } : null }));
  const arranged = cloneTableWithRows(table, { grid }, rows);
  const repaired = repairWordTableVerticalMerges(arranged);
  const result = repaired.ok ? repaired.value : arranged;
  return {
    table: result.attrs,
    rows: result.children.map((row, index) => ({ row: index, attrs: row.attrs })),
    cells: result.children.flatMap((row, index) => row.children.map((cell, at) => ({ row: index, cell: at, attrs: cell.attrs })))
  };
}

/** @param shape - A cell's place in the grid. @returns Its attributes. */
function shapeAttrs(shape: WordTableCellShape): Record<string, unknown> {
  return {
    gridSpan: shape.span,
    colspan: shape.span,
    vMerge: shape.merge === "none" ? null : shape.merge,
    ...(shape.width === undefined ? {} : { width: { value: shape.width, unit: "dxa" } })
  };
}

/** @param attrs - A cell's attributes. @returns What it is in the grid. */
function cellShape(attrs: Readonly<Record<string, unknown>>): WordTableCellShape {
  const merge = attrs.vMerge === "restart" || attrs.vMerge === "continue" ? attrs.vMerge : "none";
  const width = absoluteWidth(attrs.width);
  return { span: Math.max(1, count(attrs.gridSpan)), ...(width === undefined ? {} : { width }), merge };
}

/** @param grid - The table's `grid` attribute. @returns Its column widths, 0 for a column with none. */
function gridWidths(grid: unknown): number[] {
  return Array.isArray(grid) ? grid.map(column => absoluteWidth((column as { width?: unknown } | null)?.width) ?? 0) : [];
}

/** @param width - A width attribute. @returns It in dxa when absolute. */
function absoluteWidth(width: unknown): number | undefined {
  const { value, unit } = (width ?? {}) as { value?: unknown; unit?: unknown };
  return typeof value === "number" && unit === "dxa" ? value : undefined;
}

/** @param value - A count attribute. @returns It, or 0. */
function count(value: unknown): number {
  return typeof value === "number" && Number.isInteger(value) && value > 0 ? value : 0;
}
