import { WorkbookError } from "../../../model/error";
import { indexWorkbookRanges } from "../../../model/range-index";
import { workbookRangeSize, workbookTransactionCellLimit } from "../../../model/range";
import type { WorkbookAddress, WorkbookRange } from "../../../model/types";
import { validateWorkbookPositionEdit } from "../../../structure/positions";
import type { WorkbookRowOrder } from "../../../structure/types";
import type { WorkbookRowProjection } from "./types";

/** @param outer - Remaining coverage. @param inner - A known intersection.
 * @returns Remainder in source layout coordinates, divided along the intersection edges. */
function subtractViewRect(outer: WorkbookRange, inner: WorkbookRange): WorkbookRange[] {
  return [
    { ...outer, endRow: inner.startRow - 1 },
    { ...outer, startRow: inner.endRow + 1 },
    { ...inner, startColumn: outer.startColumn, endColumn: inner.startColumn - 1 },
    { ...inner, startColumn: inner.endColumn + 1, endColumn: outer.endColumn }
  ].filter(range => range.startRow <= range.endRow && range.startColumn <= range.endColumn);
}

/** @param a - First rectangle. @param b - Overlapping rectangle. @returns Their common positions. */
function intersectViewRect(a: WorkbookRange, b: WorkbookRange): WorkbookRange {
  return { sheetId: a.sheetId, startRow: Math.max(a.startRow, b.startRow), endRow: Math.min(a.endRow, b.endRow),
    startColumn: Math.max(a.startColumn, b.startColumn), endColumn: Math.min(a.endColumn, b.endColumn) };
}

/** @param range - Part of one independent sort rectangle.
 * @param positions - Direct or inverse permutation in the sort's coordinate span.
 * @param first - First index of that span. @returns Source or display rectangles covering the same cells. */
function reorderViewRect(range: WorkbookRange, positions: readonly number[], first: number): WorkbookRange[] {
  // Selecting every row in a band keeps the exact same set of cells in both coordinate spaces.
  if (range.startRow === first && range.endRow === first + positions.length - 1) return [range];
  const rows = positions.slice(range.startRow - first, range.endRow - first + 1).sort((a, b) => a - b);
  const strips: WorkbookRange[] = [];
  let start = rows[0]!, end = start;
  for (const row of rows.slice(1)) {
    if (row === end + 1) end = row;
    else { strips.push({ ...range, startRow: start, endRow: end }); start = end = row; }
  }
  strips.push({ ...range, startRow: start, endRow: end });
  return strips;
}

/** @param sheetId - Owner of every ordered rectangle. @param orders - Non-overlapping row permutations.
 * @returns Reusable geometry built once when a personal view changes. */
export function createWorkbookRowProjection(sheetId: string, orders: readonly WorkbookRowOrder[]): WorkbookRowProjection {
  const occupied = orders.reduce((sum, order) => sum + workbookRangeSize(order), 0);
  if (occupied > workbookTransactionCellLimit) throw new WorkbookError("resource-limit", "个人视图最多排列十万个单元格。");
  // Descendant lookups reuse both directions of the permutation and never read data or trigger a sort.
  const rectangles = orders.map(order => {
    validateWorkbookPositionEdit(order);
    if (order.sheetId !== sheetId) throw new WorkbookError("invalid-input", "同一个视图的排序范围须位于当前工作表。");
    const range = { sheetId, startRow: order.startRow, endRow: order.endRow, startColumn: order.startColumn, endColumn: order.endColumn };
    const inverse = new Array<number>(order.destinations.length);
    order.destinations.forEach((row, offset) => { inverse[row - order.startRow] = order.startRow + offset; });
    return { range, source: inverse, display: [...order.destinations] };
  }).sort((a, b) => a.range.startRow - b.range.startRow || a.range.startColumn - b.range.startColumn);
  const scan = indexWorkbookRanges(rectangles, item => item.range);
  for (const entry of rectangles) if (scan(entry.range, other => other !== entry)) {
    throw new WorkbookError("invalid-input", "同一个视图的排序区域不能重叠。");
  }

  /** @param cell - Single position. @param direction - Mapping towards source or display.
   * @returns Position in the other coordinate space. */
  function address(cell: WorkbookAddress, direction: "source" | "display"): WorkbookAddress {
    const { row, column } = cell;
    let next = row;
    scan({ sheetId: cell.sheetId, startRow: row, endRow: row, startColumn: column, endColumn: column }, item => {
      next = item[direction][row - item.range.startRow]!;
      return true;
    });
    return next === row ? cell : { ...cell, row: next };
  }

  /** @param range - Requested rectangle. @param direction - Mapping towards source or display.
   * @returns Disjoint rectangles covering the same record cells. */
  function areas(range: WorkbookRange, direction: "source" | "display"): readonly WorkbookRange[] {
    let outside = [range];
    const sorted: WorkbookRange[] = [];
    scan(range, item => {
      const overlap = intersectViewRect(range, item.range);
      const placed = reorderViewRect(overlap, item[direction], item.range.startRow);
      // Permuting the same complete set of rows leaves the selection rectangle intact.
      if (placed.length === 1 && placed[0]!.startRow === overlap.startRow && placed[0]!.endRow === overlap.endRow) return false;
      outside = outside.flatMap(rect => {
        const trimmed = intersectViewRect(rect, overlap);
        return trimmed.startRow <= trimmed.endRow && trimmed.startColumn <= trimmed.endColumn ? subtractViewRect(rect, trimmed) : [rect];
      });
      sorted.push(...placed);
      return false;
    });
    return [...outside, ...sorted];
  }

  return {
    source: cell => address(cell, "source"),
    display: cell => address(cell, "display"),
    sourceAreas: range => areas(range, "source"),
    displayAreas: range => areas(range, "display"),
    sourceRow(range) {
      if (range.startRow !== range.endRow) return;
      const expected = address({ sheetId: range.sheetId, row: range.startRow, column: range.startColumn }, "source").row;
      let coverage = 0;
      const mixed = scan(range, ({ range: rect, source }) => {
        coverage += Math.min(rect.endColumn, range.endColumn) - Math.max(rect.startColumn, range.startColumn) + 1;
        return source[range.startRow - rect.startRow] !== expected;
      });
      if (!mixed && (expected === range.startRow || coverage === range.endColumn - range.startColumn + 1)) return expected;
    },
    affects: range => scan(range, () => true)
  };
}
