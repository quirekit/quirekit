import type { QuireLayoutContainer } from "../types";
import type { QuireLayoutBoxSubLayoutFragment } from "../sub-layout";
import type { QuireBlockLayoutInput } from "../block-types";
import type { QuireTableCellFragment } from "./types";

/** Layout container for one table cell with retained query products. */
export interface QuireSinglePageTableCellLayoutContainer extends QuireLayoutContainer {
  /** Sub-layout fragments retained by snapshot adaptation. */
  readonly subLayoutFragments: readonly QuireLayoutBoxSubLayoutFragment[];
}

/** Placement products retained for one measured cell content. */
interface RetainedCellPlacement {
  /** Table identity and cell geometry the products were built for. */
  readonly key: string;
  /** Cell content container with its sub-layout products. */
  readonly container: QuireSinglePageTableCellLayoutContainer;
}

/** Placement products keyed by the measured content they were built from. */
const placements = new WeakMap<readonly QuireBlockLayoutInput[], RetainedCellPlacement>();

/**
 * Reads a cell's placement products, rebuilding them only when an input changed.
 *
 * Placement is a pure function of the table id, the cell geometry and the
 * measured content inputs. The content array keeps its identity exactly while
 * the table content cache hits, so identity plus the geometry values prove the
 * previous products are still exact.
 *
 * @param tableId - Stable table identity read by the sub-layout products.
 * @param cell - Cell geometry with its measured content inputs.
 * @param build - Builds the products when no retained entry matches.
 * @returns Retained or newly built cell content container.
 */
export function readQuireTableCellPlacement(
  tableId: string,
  cell: QuireTableCellFragment,
  build: () => QuireSinglePageTableCellLayoutContainer
): QuireSinglePageTableCellLayoutContainer {
  const children = cell.contentChildren;
  if (children.length === 0) return build();
  const key = createPlacementKey(tableId, cell);
  const retained = placements.get(children);
  if (retained?.key === key) return retained.container;
  const container = build();
  placements.set(children, { key, container });
  return container;
}

/**
 * Serializes every cell field placement reads besides the content inputs.
 *
 * @param tableId - Stable table identity.
 * @param cell - Cell geometry.
 * @returns Exact value key.
 */
function createPlacementKey(tableId: string, cell: QuireTableCellFragment): string {
  const layoutRect = cell.contentLayoutRect;
  return [
    tableId, cell.id, cell.semanticCellId, cell.range.from, cell.range.to,
    cell.rect.x, cell.rect.y, cell.rect.width, cell.rect.height,
    cell.contentRect.x, cell.contentRect.y, cell.contentRect.width, cell.contentRect.height,
    layoutRect === undefined ? "-" : `${layoutRect.x},${layoutRect.y},${layoutRect.width},${layoutRect.height}`,
    cell.clipsOverflow === true ? 1 : 0, cell.writingMode ?? "-"
  ].join("\u0001");
}
