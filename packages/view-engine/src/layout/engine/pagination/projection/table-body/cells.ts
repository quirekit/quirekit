import type { QuireDocumentRange } from "@quirekit/renderer";
import { resolveQuireTableCellAlignmentOffset, resolveQuireTableCellPartShift } from "@quirekit/layout/table";
import type {
  QuireTableCellFragment,
  QuireTableRowFragment
} from "../../../table";
import type { QuireSourceFlowClip } from "@quirekit/layout/pagination";
import { createQuireTableBodyCellSourceFlowSlice } from "./cell-slice";
import { filterQuireTableRowsCoveredByCell } from "../table/row-coverage";
import { createQuireSplitTablePartId } from "../table/part-ids";
import type { QuirePageBodyProjection } from "../types";
import { resolveQuireProjectionOccurrence } from "../occurrence";

/** Options for projecting normal table body cells into one page. */
export interface QuireTableBodyCellsPageProjectionOptions {
  /** Source table body cells in infinite-flow coordinates. */
  readonly cells: readonly QuireTableCellFragment[];
  /** Page-owned body rows already projected into source-flow page space. */
  readonly rows: readonly QuireTableRowFragment[];
  /** Page document range represented by the page fragment. */
  readonly pageRange: QuireDocumentRange;
  /** Source-flow band accepted by the page body. */
  readonly flowClip: QuireSourceFlowClip;
  /** Page-body projection used to suffix split ids. */
  readonly projection: QuirePageBodyProjection;
}

/**
 * Projects normal table body cell fragments into one page band.
 *
 * @param options - Source cells, projected rows, page range, source-flow clip, and projection.
 * @returns Page-owned table body cell fragments.
 */
export function projectQuireTableBodyCellsToPage(
  options: QuireTableBodyCellsPageProjectionOptions
): readonly QuireTableCellFragment[] {
  // Every page visits the whole table; cells outside this page's row band skip the per-row scan.
  const rowIndexes = options.rows.map((row) => row.rowIndex);
  const firstRow = Math.min(...rowIndexes), lastRow = Math.max(...rowIndexes);
  return options.cells.flatMap((cell) => {
    if (cell.gridRect.startRow > lastRow || cell.gridRect.startRow + cell.gridRect.rowSpan <= firstRow) return [];
    const coveredRows = filterQuireTableRowsCoveredByCell(cell, options.rows);
    return coveredRows.length === 0 ? []
      : projectQuireTableCellFragment(cell, options.pageRange, options.flowClip, options.projection, coveredRows);
  });
}

/**
 * Projects one cell fragment when it belongs to a projected row.
 *
 * @param cell - Source cell fragment in flow coordinates.
 * @param pageRange - Document range owned by the page.
 * @param flowClip - Flow-space page bounds.
 * @param projection - Page-body projection being applied.
 * @param coveredRows - Page-local row fragments visually covered by the cell.
 * @returns Page-local cell fragment candidates.
 */
function projectQuireTableCellFragment(
  cell: QuireTableCellFragment,
  pageRange: QuireDocumentRange,
  flowClip: QuireSourceFlowClip,
  projection: QuirePageBodyProjection,
  coveredRows: readonly QuireTableRowFragment[]
): readonly QuireTableCellFragment[] {
  // A divided row places an aligned cell's content by page part: aligned in the part where it begins, then at the top.
  const offset = resolveQuireTableCellAlignmentOffset(cell);
  const slice = createQuireTableBodyCellSourceFlowSlice(
    offset === 0 ? cell : { ...cell, contentLayoutRect: undefined },
    pageRange,
    flowClip,
    coveredRows
  );

  if (slice === null) {
    return [];
  }

  const contentShift = offset === 0 ? 0 : resolveQuireTableCellPartShift(cell, slice.flowClip);
  const lead = offset + contentShift;
  return [{
    ...cell,
    id: createQuireSplitTablePartId(
      cell.id,
      cell.range,
      pageRange,
      resolveQuireProjectionOccurrence(projection)
    ),
    range: slice.range,
    rect: slice.rect,
    contentRect: slice.contentRect,
    cellSourceFlowY: slice.cellSourceFlowY,
    cellSourceFlowHeight: slice.cellSourceFlowHeight,
    contentLayoutRect: offset === 0 ? slice.contentLayoutRect : lead <= 0 ? undefined
      : { ...slice.contentRect, y: slice.contentRect.y + lead, height: Math.max(0, slice.contentRect.height - lead) },
    ...(contentShift === 0 ? {} : { contentShift })
  }];
}
