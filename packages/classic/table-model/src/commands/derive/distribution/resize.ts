import type { Node as PMNode } from "@quirekit/pm";
import type { WordTableGridColumn } from "../../../types";
import type { SetWordTableColumnWidthOptions, WordTableCommandResult } from "../../types";
import { setGridColumnWidth } from "../formatting/grid";
import { writeTableCellWidths } from "./cells";
import type { WordTableMeasuredSizing } from "./types";
import { validMeasuredSizing } from "./sizing";

/** Twips in one CSS pixel. */
const twipsPerPixel = 15;

/**
 * Sets one column's width in the grid and in the cells it carries, because Word lays out by the cells.
 * With the laid-out widths at hand, every other column keeps the width it is shown at.
 *
 * @param table - Canonical source table with at least the requested column.
 * @param columnCount - Grid column count.
 * @param options - Column and its requested width.
 * @param sizing - Laid-out widths of this exact table, or null when it is not on screen.
 * @returns Fixed-layout table, or a guarded failure.
 */
export function resizeTableColumn(
  table: PMNode,
  columnCount: number,
  options: SetWordTableColumnWidthOptions,
  sizing: WordTableMeasuredSizing | null
): WordTableCommandResult<PMNode> {
  const { columnIndex, width } = options;
  const shown = width?.unit === "dxa" && width.value !== null && sizing !== null && validMeasuredSizing(table, sizing)
    ? resolveStoredWidths(table, columnIndex, width.value, sizing.columnWidths) : null;
  const grid = shown === null
    ? setGridColumnWidth(table.attrs.grid, columnCount, columnIndex, width)
    : setGridColumnWidth(table.attrs.grid, columnCount, columnIndex, null).map((column, index) => ({
        ...column, width: { value: shown[index]!, unit: "dxa" as const } }));
  const total = sumTwips(grid);
  return writeTableCellWidths(table, {
    ...(width === null ? {} : { tableLayout: "fixed" }),
    ...(shown !== null && total !== undefined && table.attrs.width?.unit === "dxa"
      && !isShrunk(table, sizing!.columnWidths) ? { width: { value: total, unit: "dxa" } } : {}),
    grid
  }, (start, span) => {
    if (shown === null && (columnIndex < start || columnIndex >= start + span)) return undefined;
    if (span === 1) return grid[start]?.width as Readonly<Record<string, unknown>> | null ?? null;
    const value = sumTwips(grid.slice(start, start + span));
    return value === undefined ? undefined : { value, unit: "dxa" };
  });
}

/**
 * Turns the width a column should be shown at into the widths to store.
 *
 * A fixed table wider than its text column is shown shrunk while its stored widths stay. There the
 * resized column is stored in the same proportion, so that it is shown at exactly the requested width.
 *
 * @param table - Source table.
 * @param columnIndex - Resized column.
 * @param requested - Requested shown width in twips.
 * @param shownWidths - Current shown widths in CSS pixels.
 * @returns Twip width of every column.
 */
function resolveStoredWidths(table: PMNode, columnIndex: number, requested: number, shownWidths: readonly number[]): readonly number[] {
  const stored = readStoredWidths(table, shownWidths.length);
  if (!isShrunk(table, shownWidths)) {
    return shownWidths.map((shown, index) => {
      if (index === columnIndex) return requested;
      const own = stored[index];
      // A width that already displays as stored keeps its exact value.
      return own !== undefined && Math.abs(own / twipsPerPixel - shown) < 0.5 ? own : Math.max(1, Math.round(shown * twipsPerPixel));
    });
  }
  const available = shownWidths.reduce((sum, shown) => sum + shown, 0) * twipsPerPixel;
  const others = stored.reduce<number>((sum, own, index) => index === columnIndex ? sum : sum + own!, 0);
  const room = available - requested;
  // Nothing is left to scale against once the column takes the whole width or the table fits again.
  const value = room > 0 && others > room ? Math.max(1, Math.round(requested * others / room)) : requested;
  return stored.map((own, index) => index === columnIndex ? value : own!);
}

/**
 * @param table - Source table.
 * @param shownWidths - Current shown widths in CSS pixels.
 * @returns Whether a fixed table is shown narrower than its stored widths.
 */
function isShrunk(table: PMNode, shownWidths: readonly number[]): boolean {
  if (table.attrs.tableLayout !== "fixed") return false;
  const stored = readStoredWidths(table, shownWidths.length);
  if (stored.some(width => width === undefined)) return false;
  const total = stored.reduce<number>((sum, width) => sum + width!, 0) / twipsPerPixel;
  return total - shownWidths.reduce((sum, width) => sum + width, 0) > 0.5;
}

/**
 * @param table - Source table.
 * @param count - Grid column count.
 * @returns Stored twip width of each column, undefined where the grid states none.
 */
function readStoredWidths(table: PMNode, count: number): readonly (number | undefined)[] {
  const grid: readonly WordTableGridColumn[] = Array.isArray(table.attrs.grid) ? table.attrs.grid : [];
  return Array.from({ length: count }, (_, index) => {
    const width = grid[index]?.width;
    return width?.unit === "dxa" && width.value !== null && width.value > 0 ? width.value : undefined;
  });
}

/** @param columns - Grid columns. @returns Their total in twips, or undefined when one has no twip width. */
function sumTwips(columns: readonly WordTableGridColumn[]): number | undefined {
  let total = 0;
  for (const { width } of columns) {
    if (width?.unit !== "dxa" || width.value === null) return undefined;
    total += width.value;
  }
  return total;
}
