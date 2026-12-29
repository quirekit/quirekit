import type { Node as PMNode } from "@quirekit/pm";
import { cloneCellWithAttrs, cloneRowWithAttrs, cloneTableWithRows } from "../derive/node/clone";

/**
 * Takes away the grid lines that only removed rows used, as Word does when rows go: of a line in the middle the two
 * columns become one, and columns past the end that nothing covers any more go. Lines no row used before stay.
 *
 * @param before - Table before rows were removed.
 * @param after - Table with the rows that are left.
 * @returns The table on its new grid, or `after` when no line goes.
 */
export function dropGridLinesOfRemovedRows(before: PMNode, after: PMNode): PMNode {
  const oldLines = linesOf(before), newLines = linesOf(after), end = lastOf(newLines);
  const unused = [...oldLines].filter(line => !newLines.has(line) && line > 0 && line < end);
  const spare = Math.max(lastOf(oldLines), end);
  if (unused.length === 0 && spare === end) return after;

  /** @param line - Line of the old grid. @returns The same line in the new one. */
  const moved = (line: number): number =>
    line - unused.filter(one => one <= line).length - Math.max(0, Math.min(line, spare) - end);
  const grid: unknown[] = [];
  const columns = Array.isArray(after.attrs.grid) ? after.attrs.grid as unknown[] : [];
  columns.forEach((column, index) => {
    if (index >= end && index < spare) return;
    if (unused.includes(index) && grid.length > 0) grid[grid.length - 1] = joined(grid[grid.length - 1], column);
    else grid.push(column);
  });

  const rows = after.children.map(row => {
    let at = count(row.attrs.gridBefore);
    const cells = row.children.map(cell => {
      const from = at;
      at += span(cell);
      const width = moved(at) - moved(from);
      return width === span(cell) ? cell : cloneCellWithAttrs(cell, { gridSpan: width, colspan: width });
    });
    const gridAfter = moved(at + count(row.attrs.gridAfter)) - moved(at);
    return cloneRowWithAttrs(row, { gridBefore: moved(count(row.attrs.gridBefore)), gridAfter }, cells);
  });
  return cloneTableWithRows(after, { grid }, rows);
}

/** @param table - Table node. @returns Grid lines its cells start or end at. */
function linesOf(table: PMNode): Set<number> {
  const lines = new Set<number>();
  table.forEach(row => {
    let at = count(row.attrs.gridBefore);
    row.forEach(cell => {
      lines.add(at);
      at += span(cell);
      lines.add(at);
    });
  });
  return lines;
}

/** @param lines - Grid lines. @returns The last one, 0 without any. */
function lastOf(lines: ReadonlySet<number>): number {
  return Math.max(0, ...lines);
}

/** @param left - A grid column. @param right - The column after it. @returns One column as wide as both. */
function joined(left: unknown, right: unknown): unknown {
  const one = (left ?? {}) as { width?: { value?: unknown; unit?: unknown } | null };
  const two = (right ?? {}) as { width?: { value?: unknown; unit?: unknown } | null };
  const a = one.width, b = two.width;
  if (typeof a?.value !== "number" || typeof b?.value !== "number" || a.unit !== b.unit) return left;
  return { ...one, width: { ...a, value: a.value + b.value } };
}

/** @param cell - Cell node. @returns Columns it spans. */
function span(cell: PMNode): number {
  return Math.max(1, count(cell.attrs.gridSpan));
}

/** @param value - A count attribute. @returns It, or 0. */
function count(value: unknown): number {
  return typeof value === "number" && Number.isInteger(value) && value > 0 ? value : 0;
}
