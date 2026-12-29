import type { QuireTableGridCellConstraint } from "../types";
import { cutWidths, growToLevel, sumWidths } from "./distribute";

/** Width available to columns that share a table. */
export interface QuireTableAutoFitExtent {
  /** Width the table declares, or null when its content decides. */
  readonly declaredWidth: number | null;
  /** Width of the flow containing the table. */
  readonly room: number;
}

/** What the cells of one column ask together. */
interface Column {
  /** Longest content that cannot wrap. */
  min: number;
  /** Content set on one line. */
  max: number;
  /** Widest width its cells declare. */
  width: number | null;
  /** Largest share of the table its cells declare. */
  share: number | null;
}

/** Columns of one auto-fit table, as its cells ask for them. */
export type QuireTableAutoFitColumns = readonly Readonly<Column>[];

/**
 * Collects what the cells ask of every column.
 *
 * The declared grid takes no part, except where a column only has cells
 * reaching across it: nothing else tells how such columns share the cell.
 *
 * @param constraints - Cell constraints in source order.
 * @param gridWidths - Declared grid widths, null where absent.
 * @returns Columns in grid order.
 */
export function collectQuireTableAutoFitColumns(
  constraints: readonly QuireTableGridCellConstraint[],
  gridWidths: readonly (number | null)[]
): QuireTableAutoFitColumns {
  const columns: Column[] = gridWidths.map(() => ({ min: 0, max: 0, width: null, share: null }));
  const single = new Set<number>();
  const across = constraints.filter(cell => cell.columnSpan > 1 && cell.startColumn < columns.length);
  for (const cell of constraints) {
    const column = columns[cell.startColumn];
    if (column === undefined || cell.columnSpan > 1) continue;
    single.add(cell.startColumn);
    column.min = Math.max(column.min, cell.minWidth);
    column.max = Math.max(column.max, cell.maxWidth, cell.minWidth);
    if (cell.preferredShare !== undefined) column.share = Math.max(column.share ?? 0, cell.preferredShare);
    else if (cell.preferredWidth !== undefined) column.width = Math.max(column.width ?? 0, cell.preferredWidth);
  }

  const grid = sumWidths(gridWidths.map(width => width ?? 0));
  for (const [index, column] of columns.entries()) {
    const width = gridWidths[index] ?? null;
    if (single.has(index) || width === null) continue;
    const over = across.filter(cell => index >= cell.startColumn && index < cell.startColumn + cell.columnSpan);
    if (over.length === 0 || over.some(cell => cell.preferredWidth !== undefined)) column.width = width;
    else if (over.some(cell => cell.preferredShare !== undefined) && grid > 0) column.share = width / grid;
  }

  // Narrow spans first: a wider one then only adds what they leave it short of.
  for (const cell of across.sort((left, right) => left.columnSpan - right.columnSpan)) {
    widenColumns(columns.slice(cell.startColumn, cell.startColumn + cell.columnSpan), cell);
  }
  return columns;
}

/**
 * Measures how narrow the columns can be and how wide they are when the table declares no width.
 *
 * @param columns - Columns to measure.
 * @param room - Width of the containing flow.
 * @returns Least width, and the width taken within the room.
 */
export function measureQuireTableAutoFitColumns(
  columns: QuireTableAutoFitColumns,
  room: number
): { readonly minWidth: number; readonly naturalWidth: number } {
  const minWidth = sumWidths(columns.map(column => column.min));
  const shares = sumWidths(columns.map(column => column.share ?? 0));
  let natural = sumWidths(columns.filter(column => column.share === null).map(idealWidth));
  if (shares > 0) {
    // Shares are of a table wide enough for their content and for the other
    // columns in what they leave.
    if (natural > 0) natural = shares < 1 ? natural / (1 - shares) : room;
    for (const column of columns) if (column.share) natural = Math.max(natural, column.max / column.share);
  }
  return { minWidth, naturalWidth: Math.max(minWidth, Math.min(natural, room)) };
}

/**
 * Sizes the columns as Word does: content that cannot wrap comes first, then
 * shares, then declared widths, then the text of cells declaring none.
 *
 * @param columns - Columns in grid order.
 * @param extent - Width the table declares and has room for.
 * @returns Column widths in grid order.
 */
export function resolveQuireTableAutoFitWidths(
  columns: QuireTableAutoFitColumns,
  extent: QuireTableAutoFitExtent
): readonly number[] {
  const { minWidth, naturalWidth } = measureQuireTableAutoFitColumns(columns, extent.room);
  const total = Math.min(
    Math.max(extent.declaredWidth ?? naturalWidth, minWidth),
    Math.max(extent.declaredWidth ?? 0, extent.room)
  );
  const widths = columns.map(column => column.min);
  if (minWidth >= total) return cutWidths(widths, total);

  const levels = [
    columns.map(column => column.share === null ? null : column.share * total),
    columns.map(column => column.width),
    columns.map(column => isOpen(column) ? column.max : null)
  ];
  for (const level of levels) if (!growToLevel(widths, level, total)) return widths;

  // What is left goes to the columns sized by their content, else to those
  // without a share, else to all.
  const left = total - sumWidths(widths);
  for (const takes of [isOpen, (column: Column) => column.share === null, () => true]) {
    const taking = sumWidths(widths.filter((_, index) => takes(columns[index]!)));
    if (taking > 0) return widths.map((width, index) => takes(columns[index]!) ? width * (1 + left / taking) : width);
  }
  return widths;
}

/**
 * Widens the columns under one spanning cell until they hold it.
 *
 * @param columns - Mutable columns the cell covers.
 * @param cell - Spanning cell constraint.
 */
function widenColumns(columns: Column[], cell: QuireTableGridCellConstraint): void {
  const open = columns.filter(isOpen);
  const ideal = sumWidths(columns.map(idealWidth));
  const content = sumWidths(open.map(column => column.max));
  const partOf = (column: Column): number => content > 0 ? column.max / content : 1 / open.length;
  if (cell.preferredWidth !== undefined) {
    const lack = cell.preferredWidth - ideal;
    const last = columns.at(-1);
    if (lack > 0 && last !== undefined && columns.every(column => column.width !== null)) {
      // The end of the cell moves, and with it the end of the last column.
      last.width = idealWidth(last) + lack;
    } else if (lack > 0) {
      for (const [column, width] of open.map(column => [column, idealWidth(column) + lack * partOf(column)] as const)) column.width = width;
    }
  } else if (cell.preferredShare === undefined && cell.maxWidth > ideal) {
    for (const [column, max] of open.map(column => [column, column.max + (cell.maxWidth - ideal) * partOf(column)] as const)) column.max = max;
  }

  const short = cell.minWidth - sumWidths(columns.map(column => column.min));
  if (short <= 0) return;
  const ideals = columns.map(idealWidth);
  const all = sumWidths(ideals);
  for (const [index, column] of columns.entries()) {
    column.min += short * (all > 0 ? ideals[index]! / all : 1 / columns.length);
    column.max = Math.max(column.max, column.min);
  }
}

/** @param column - Column to read. @returns Its width where there is room for all columns. */
function idealWidth(column: Column): number {
  return Math.max(column.min, column.width ?? column.max);
}

/** @param column - Column to read. @returns Whether its cells leave its width to their content. */
function isOpen(column: Column): boolean {
  return column.width === null && column.share === null;
}
