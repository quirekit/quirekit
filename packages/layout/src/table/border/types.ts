import type {
  QuireTableCellGeometry,
  QuireTableGeometrySnapshot,
  QuireTableRowGeometry
} from "../types";

/** Physical bounds a cell edge is compared against to classify outside borders. */
export interface QuireTableCellEdgeBounds {
  /** Top edge of all visible cells. */
  readonly top: number;
  /** Right edge of the cells sharing a source row with the inspected cell. */
  readonly right: number;
  /** Bottom edge of all visible cells. */
  readonly bottom: number;
  /** Left edge of the cells sharing a source row with the inspected cell. */
  readonly left: number;
}

/** Resolves outside-edge bounds for one cell of a prepared table snapshot. */
export type QuireTableCellEdgeBoundsResolver = (
  cell: QuireTableCellGeometry
) => QuireTableCellEdgeBounds;

/** Per-snapshot lookups shared by every cell edge during candidate collection. */
export interface SourceCandidateIndex {
  /** Table snapshot being inspected. */
  readonly snapshot: QuireTableGeometrySnapshot;
  /** Outside-edge bounds prepared once for the snapshot. */
  readonly edgeBounds: QuireTableCellEdgeBoundsResolver;
  /** Row fragments by row index, in visual order. */
  readonly rowsByIndex: ReadonlyMap<number, readonly QuireTableRowGeometry[]>;
  /** Visual order of each row fragment. */
  readonly rowOrder: ReadonlyMap<QuireTableRowGeometry, number>;
}
