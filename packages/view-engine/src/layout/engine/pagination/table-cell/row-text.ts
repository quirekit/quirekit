import type { QuireTextFragment } from "@quirekit/layout/text";
import { resolveQuireTableCellAlignmentOffset } from "@quirekit/layout/table";
import {
  doesQuireTextFragmentBaselineBelongToRectY,
  groupQuireTextFragmentsIntoLines
} from "@quirekit/layout/pagination";
import {
  createQuireTableCellSliceIdentity
} from "../../table/sub-layout";
import type { QuireTableCellFragment } from "../../table";
import type {
  QuireTableCellRowLineSlice,
  QuireTableCellRowSubLayoutProjectionInput,
  QuireTableCellRowTextSlice
} from "./types";

/** Row and id lookups prepared once for one table's cell list. */
interface TableCellRowIndex {
  /** Cells covering each row index in source order, or null when spans are not plain integers. */
  readonly byRow: ReadonlyMap<number, readonly QuireTableCellFragment[]> | null;
  /** First cell for each cell id. */
  readonly byId: ReadonlyMap<string, QuireTableCellFragment>;
}

/** Longest row span indexed directly; longer spans fall back to scanning. */
const maxIndexedRowSpan = 10_000;

/** Cell lookups shared by every row of one table measurement. */
const cellRowIndexes = new WeakMap<readonly QuireTableCellFragment[], TableCellRowIndex>();

/**
 * Collects row-owned text slices from table-cell sub-layout projections.
 *
 * @param input - Row, covering cells, and table-cell sub-layout results.
 * @returns Cell text slices that contribute visible text to the row.
 */
export function collectQuireTableCellRowTextSlices(
  input: QuireTableCellRowSubLayoutProjectionInput
): readonly QuireTableCellRowTextSlice[] {
  const rowCells = findCellsCoveringRow(input);

  return rowCells.flatMap((cell): readonly QuireTableCellRowTextSlice[] => {
    const text = input.readCellText(cell.id);

    if (text === undefined) {
      return [];
    }

    const fragments = text.filter((fragment) =>
      doesQuireTextFragmentBaselineBelongToRectY(fragment, input.row.rect) &&
      doesQuireTextFragmentBaselineBelongToRectY(fragment, cell.contentRect)
    );

    if (fragments.length === 0) {
      return [];
    }

    return [
      {
        ...createQuireTableCellSliceIdentity(cell),
        range: cell.range,
        contentRect: cell.contentRect,
        fragments
      }
    ];
  });
}

/**
 * Collects row-owned visual line slices from table-cell sub-layout projections.
 *
 * @param input - Row, covering cells, and table-cell sub-layout results.
 * @returns Cell-owned line slices in source-flow order.
 */
export function collectQuireTableCellRowLineSlices(
  input: QuireTableCellRowSubLayoutProjectionInput
): readonly QuireTableCellRowLineSlice[] {
  return collectQuireTableCellRowTextSlices(input)
    .flatMap(({ range, fragments, ...identity }) => {
      // A row breaks where its lines sit before vertical alignment; page parts realign them, as Word does.
      const offset = resolveQuireTableCellAlignmentOffset(readCellRowIndex(input.cells).byId.get(identity.cellId)!);
      return groupQuireTextFragmentsIntoLines(fragments).map((line) => ({
        ...identity, cellRange: range, from: line.from, to: line.to, top: line.top - offset, bottom: line.bottom - offset
      }));
    })
    .sort(compareQuireTableCellRowLineSlices);
}

/**
 * Sorts cell line slices into row source-flow order.
 *
 * @param first - First cell line slice.
 * @param second - Second cell line slice.
 * @returns Negative when first should sort before second.
 */
export function compareQuireTableCellRowLineSlices(
  first: QuireTableCellRowLineSlice,
  second: QuireTableCellRowLineSlice
): number {
  if (first.top !== second.top) {
    return first.top - second.top;
  }

  if (first.contentRect.x !== second.contentRect.x) {
    return first.contentRect.x - second.contentRect.x;
  }

  return first.from - second.from;
}

/**
 * Finds the cells whose row span covers the measured row, in source order.
 *
 * @param input - Row and the table's cells.
 * @returns Cells covering the row.
 */
function findCellsCoveringRow(
  input: QuireTableCellRowSubLayoutProjectionInput
): readonly QuireTableCellFragment[] {
  const rowIndex = input.row.rowIndex;
  const byRow = readCellRowIndex(input.cells).byRow;

  if (byRow !== null && Number.isInteger(rowIndex)) {
    return byRow.get(rowIndex) ?? [];
  }

  return input.cells.filter((cell) =>
    cell.gridRect.startRow <= rowIndex &&
    rowIndex < cell.gridRect.startRow + cell.gridRect.rowSpan
  );
}

/**
 * Reads or builds the row and id lookups of one cell list.
 *
 * Every row of a table is measured against the same cell list, so building the
 * lookups once keeps row text collection linear in the number of cells.
 *
 * @param cells - Table cell fragments.
 * @returns Lookups for the cell list.
 */
function readCellRowIndex(cells: readonly QuireTableCellFragment[]): TableCellRowIndex {
  const cached = cellRowIndexes.get(cells);
  if (cached !== undefined) return cached;

  const byId = new Map<string, QuireTableCellFragment>();
  let byRow: Map<number, QuireTableCellFragment[]> | null = new Map();
  for (const cell of cells) {
    if (!byId.has(cell.id)) byId.set(cell.id, cell);
    const { startRow, rowSpan } = cell.gridRect;
    if (byRow === null) continue;
    if (!Number.isInteger(startRow) || !Number.isInteger(rowSpan) || rowSpan > maxIndexedRowSpan) {
      byRow = null;
      continue;
    }
    for (let row = startRow; row < startRow + rowSpan; row++) {
      const covering = byRow.get(row);
      if (covering === undefined) byRow.set(row, [cell]);
      else covering.push(cell);
    }
  }

  const index = { byRow, byId };
  cellRowIndexes.set(cells, index);
  return index;
}
