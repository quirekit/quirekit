import { LexerTreeBuilder } from "@univerjs/engine-formula";
import { workbookColumns, workbookRows, type WorkbookCell, type WorkbookStoredHyperlink } from "@quirekit/workbook";
import { translateUniverFormula } from "../../../references/lexer";
import { clipboardColumn } from "./visibility";
import type { GridClipboardDestination, GridClipboardSource } from "../types";

/** @param display - Target after filtering, in the user's coordinate space.
 * @param physical - Physical row numbers in display order. @param height - Oriented rows per copy.
 * @param width - Oriented columns per copy. @param transpose - Whether to swap the original axes.
 * @returns A single coordinate mapping shared by content, references, styles and links. */
export function createClipboardPlacement(display: GridClipboardDestination, physical: readonly number[],
  height: number, width: number, transpose: boolean) {
  const { range } = display;
  const columns = display.columns?.length ?? range.endColumn - range.startColumn + 1;
  const across = columns / width;
  const copies = across * (physical.length / height);
  const moved = physical.some((row, index) => row !== display.rows[index]);
  const order = physical.map((row, index) => ({ row, index }));
  if (moved) order.sort((a, b) => a.row - b.row);
  const reordered = order.some(({ index }, position) => index !== position);
  const target = moved ? { ...display, range: { ...range, startRow: order[0]!.row, endRow: order.at(-1)!.row },
    rows: order.map(({ row }) => row) } : display;

  /** @param matrix - One copy in original orientation. @returns Complete rows in physical write order. */
  function arrange<Value>(matrix: readonly (readonly Value[])[]): (Value | null)[][] {
    return order.map(({ index }) => Array.from({ length: columns }, (_, column) =>
      matrix[transpose ? column % width : index % height]?.[transpose ? index % height : column % width] ?? null));
  }

  /** @param entries - Links within the captured matrix. @returns Link offsets in the expanded physical matrix. */
  function links(entries: readonly WorkbookStoredHyperlink[]): WorkbookStoredHyperlink[] {
    if (!entries.length) return [];
    const indices = new Map(order.map(({ index }, position) => [index, position]));
    if (entries.length > height * width) throw new Error("复制的链接位置无效。");
    return entries.flatMap(entry => {
      const row = transpose ? entry.column : entry.row;
      const column = transpose ? entry.row : entry.column;
      if (!Number.isSafeInteger(row) || !Number.isSafeInteger(column) || row < 0 || row >= height || column < 0 || column >= width) {
        throw new Error("复制的链接位置无效。");
      }
      return Array.from({ length: copies }, (_, tile) => ({
        row: indices.get(Math.floor(tile / across) * height + row)!,
        column: tile % across * width + column, hyperlink: entry.hyperlink
      }));
    });
  }

  /** @param cells - Inputs already arranged in physical order. @param basis - Coordinates at copy time, when known.
   * @returns The command's source if it can translate directly. Otherwise the matrix is translated in place. */
  function translate(cells: (WorkbookCell | null)[][], basis: GridClipboardSource | undefined) {
    if (basis && (!Array.isArray(basis.rows) || basis.rows.length !== (transpose ? width : height)
      || basis.rows.some(row => !Number.isSafeInteger(row) || row < 0 || row >= workbookRows)
      || !Number.isSafeInteger(basis.startColumn) || basis.startColumn < 0
      || basis.startColumn + (transpose ? height : width) > workbookColumns
      || basis.columns !== undefined && (!Array.isArray(basis.columns) || basis.columns.length !== (transpose ? height : width)
        || basis.columns[0] !== basis.startColumn || basis.columns.some((column, i) => !Number.isSafeInteger(column)
          || column >= workbookColumns || i > 0 && column <= basis.columns![i - 1]!)))) throw new Error("复制的源位置无效。");

    // A single ordered copy can use the command's native source descriptor. Repeated rows have no monotonic source axis.
    if (copies === 1 && !basis) return;
    if (copies === 1 && basis && !basis.columns && !reordered && basis.rows.every((row, i) => !i || row > basis.rows[i - 1]!)) {
      return { rows: basis.rows, startColumn: basis.startColumn, ...(transpose && { transpose }) };
    }
    let lexer: LexerTreeBuilder | undefined;
    try {
      for (const [position, { row, index }] of order.entries()) {
        const line = cells[position]!;
        for (const [column, cell] of line.entries()) {
          if (cell?.kind !== "formula") continue;
          // Plain text has no source coordinates. Its first copy establishes the original formula positions.
          const dy = row - (basis ? basis.rows[transpose ? column % width : index % height]! : physical[index % height]!);
          const sourceIndex = transpose ? index % height : column % width;
          const original = basis ? basis.columns?.[sourceIndex] ?? basis.startColumn + sourceIndex : clipboardColumn(display, column % width);
          const dx = clipboardColumn(display, column) - original;
          if (dy || dx) line[column] = { kind: "formula", formula: translateUniverFormula(lexer ??= new LexerTreeBuilder(), cell.formula, dy, dx) };
        }
      }
    } finally { lexer?.dispose(); }
  }

  return { target, copies, moved, reordered, arrange, links, translate };
}
