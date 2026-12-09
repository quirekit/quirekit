import type { QuireRect } from "@quirekit/renderer";
import type { QuireInlineExclusionGeometry } from "../../inline/flow-region/exclusion-geometry";
import type { QuirePageColumnTemplate } from "../geometry/types";
import type { QuirePageFragment } from "../types";

/** Source-flow rows accepted by a column narrower than the measure width. */
export interface QuireColumnWidthDeficit {
  /** Source-flow top of the rows. */
  readonly y: number;
  /** Source-flow height of the rows. */
  readonly height: number;
  /** Measure width the column cannot hold. */
  readonly deficit: number;
}

/** Inline space removed at the end of a textblock's rows. */
export interface QuireColumnWidthExclusion {
  /** Rectangle in the textblock's local coordinates. */
  readonly rect: QuireRect;
  /** Rectangular exclusion geometry without clearance. */
  readonly geometry: QuireInlineExclusionGeometry;
}

/** @param columns - Section column template. @returns Whether some column is narrower than the measure width. */
export function hasQuireUnequalColumns(columns: QuirePageColumnTemplate | undefined): boolean {
  return columns?.columns.some(column => column.width < columns.measureWidth - 0.5) ?? false;
}

/**
 * Collects the source-flow rows each narrower column accepted. Body text is
 * measured once at the widest column; these rows tell the next reflow how much
 * line end every column cannot hold.
 *
 * @param pages - Paginated pages with their accepted columns.
 * @param columns - Section column template the source flow was measured with.
 * @returns Deficit bands in source-flow order; empty for equal or absent columns.
 */
export function resolveQuireColumnWidthDeficits(pages: readonly QuirePageFragment[], columns: QuirePageColumnTemplate | undefined): QuireColumnWidthDeficit[] {
  const deficits: QuireColumnWidthDeficit[] = [];
  if (!hasQuireUnequalColumns(columns)) return deficits;
  for (const column of pages.flatMap(page => page.columns ?? [])) {
    const deficit = columns!.measureWidth - column.bodyRect.width;
    if (deficit > 0.5 && column.sourceFlowY !== undefined && column.sourceFlowHeight) {
      deficits.push({ y: column.sourceFlowY, height: column.sourceFlowHeight, deficit });
    }
  }
  return deficits;
}

/**
 * Projects deficit bands onto one textblock as exclusions at its line end, so
 * paragraph indents stay relative to the column edge.
 *
 * @param deficits - Deficit bands in source-flow coordinates.
 * @param box - Textblock rectangle in source-flow coordinates.
 * @returns Exclusions in the textblock's local coordinates.
 */
export function createQuireColumnWidthExclusions(deficits: readonly QuireColumnWidthDeficit[], box: QuireRect): QuireColumnWidthExclusion[] {
  return deficits.filter(band => band.y < box.y + box.height && band.y + band.height > box.y).map(band => {
    const rect = { x: box.width - band.deficit, y: band.y - box.y, width: band.deficit, height: band.height };
    return { rect, geometry: { kind: "rectangle", bounds: rect, side: "both",
      clearance: { blockStart: 0, inlineEnd: 0, blockEnd: 0, inlineStart: 0 } } };
  });
}
