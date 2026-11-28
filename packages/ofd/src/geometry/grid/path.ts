import type { OFDPathCommand } from "../../model/types";
import type { OFDGridCellBounds } from "./types";
import { mapOFDGridCells } from "./topology";

/**
 * Projects track boundaries to standard OFD line commands, omitting merged interior edges.
 * @param rowHeights - Positive row heights in millimetres.
 * @param columnWidths - Positive column widths.
 * @param cells - Optional complete rectangle partition.
 * @returns Path in grid-local millimetres.
 */
export function createOFDGridPath(
  rowHeights: readonly number[],
  columnWidths: readonly number[],
  cells?: readonly OFDGridCellBounds[]
): readonly OFDPathCommand[] {
  const rows = rowHeights.length;
  const columns = columnWidths.length;

  if (
    !rows ||
    rows > 100 ||
    !columns ||
    columns > 20 ||
    [...rowHeights, ...columnWidths].some(n => !Number.isFinite(n) || n <= 0)
  ) {
    throw new Error("Invalid grid tracks.");
  }

  const slots = cells
    ? mapOFDGridCells(rows, columns, cells)
    : Array.from({ length: rows * columns }, (_, i) => i);
  const xs = [0];
  const ys = [0];
  const commands: OFDPathCommand[] = [];

  for (const width of columnWidths) {
    xs.push(xs.at(-1)! + width);
  }
  for (const height of rowHeights) {
    ys.push(ys.at(-1)! + height);
  }
  // Coalesce contiguous visible edges so ordinary grids retain compact full-width paths.
  for (let row = 0; row <= rows; row++) {
    let start = -1;
    for (let column = 0; column <= columns; column++) {
      const visible =
        column < columns &&
        (row === 0 ||
          row === rows ||
          slots[(row - 1) * columns + column] !== slots[row * columns + column]);
      if (visible && start < 0) {
        start = column;
      }
      if (!visible && start >= 0) {
        commands.push(
          { type: "move", x: xs[start]!, y: ys[row]! },
          { type: "line", x: xs[column]!, y: ys[row]! }
        );
        start = -1;
      }
    }
  }
  for (let column = 0; column <= columns; column++) {
    let start = -1;
    for (let row = 0; row <= rows; row++) {
      const visible =
        row < rows &&
        (column === 0 ||
          column === columns ||
          slots[row * columns + column - 1] !== slots[row * columns + column]);
      if (visible && start < 0) {
        start = row;
      }
      if (!visible && start >= 0) {
        commands.push(
          { type: "move", x: xs[column]!, y: ys[start]! },
          { type: "line", x: xs[column]!, y: ys[row]! }
        );
        start = -1;
      }
    }
  }
  return commands;
}
