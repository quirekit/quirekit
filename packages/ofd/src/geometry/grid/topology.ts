import type { OFDGridCellBounds } from "./types";

/**
 * Validates a bounded partition and maps every track slot to its owning rectangle.
 * @param rows - Row count.
 * @param columns - Column count.
 * @param cells - Rectangles in origin order.
 * @returns Row-major owner indices; throws for gaps, overlaps, duplicate or unordered origins.
 */
export function mapOFDGridCells(
  rows: number,
  columns: number,
  cells: readonly OFDGridCellBounds[]
): readonly number[] {
  if (
    !Number.isSafeInteger(rows) ||
    rows < 1 ||
    rows > 100 ||
    !Number.isSafeInteger(columns) ||
    columns < 1 ||
    columns > 20 ||
    !Array.isArray(cells) ||
    !cells.length ||
    cells.length > rows * columns
  ) {
    throw new Error("Invalid grid partition.");
  }

  const slots = Array<number>(rows * columns).fill(-1);
  let previous = -1;

  for (const [index, cell] of cells.entries()) {
    if (!cell) {
      throw new Error("Missing grid rectangle.");
    }

    const { row, column } = cell;
    const height = cell.rowSpan === undefined ? 1 : cell.rowSpan;
    const width = cell.columnSpan === undefined ? 1 : cell.columnSpan;

    if (
      ![row, column, height, width].every(Number.isSafeInteger) ||
      row < 0 ||
      column < 0 ||
      height < 1 ||
      width < 1 ||
      row + height > rows ||
      column + width > columns ||
      row * columns + column <= previous
    ) {
      throw new Error("Invalid grid rectangle.");
    }

    previous = row * columns + column;

    for (let r = row; r < row + height; r++) {
      for (let c = column; c < column + width; c++) {
        const offset = r * columns + c;
        if (slots[offset] !== -1) {
          throw new Error("Overlapping grid rectangles.");
        }
        slots[offset] = index;
      }
    }
  }
  if (slots.includes(-1)) {
    throw new Error("Incomplete grid partition.");
  }
  return Object.freeze(slots);
}
