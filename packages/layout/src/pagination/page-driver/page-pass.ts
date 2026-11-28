import { paginateQuireMeasuredContainer } from "../container";
import { resolveQuirePageGeometryForIndex } from "../geometry";
import type { QuirePageFragment } from "../types";
import { paginateQuireBalancedColumnPage } from "./column-page";
import { createQuireAcceptedPageFragment, resolveQuirePageLeadingBandForPage } from "./page-fragment";
import type {
  QuireDrivenAcceptedPageResult,
  QuireDrivenPagePass,
  QuireMeasuredContainerDriveContinuation,
  QuireMeasuredContainerPageDriveOptions
} from "./types";

/**
 * Runs the pagination routine for one page of the driver.
 *
 * A page without column rectangles is one flow below its leading band; a page
 * with them fills and balances its columns. A column that requests a backtrack
 * is reported as a backtrack of the page.
 *
 * @param options - Drive options carrying the container, geometry template and policies.
 * @param position - First item, page index, page-top flag and incoming resume state of the page.
 * @returns Page geometry, leading band and routine result.
 */
export function paginateQuireDrivenPage(
  options: QuireMeasuredContainerPageDriveOptions,
  position: QuireMeasuredContainerDriveContinuation
): QuireDrivenPagePass {
  const { container } = options;
  const { startIndex, pageIndex, isPageTop, endInfo } = position;
  const geometry = resolveQuirePageGeometryForIndex(options.pageGeometry, pageIndex);
  const collectSourceContext =
    options.collectSourceContextForPage?.({ pageIndex, geometry }) ?? true;
  const columnRects = geometry.columnRects;
  const pageLeadingBand = columnRects === undefined
    ? resolveQuirePageLeadingBandForPage(container, startIndex)
    : null;
  const result = columnRects === undefined
    ? paginateQuireMeasuredContainer({
        container,
        startIndex,
        availableHeight: Math.max(
          0,
          geometry.bodyRect.height - (pageLeadingBand?.height ?? 0)
        ),
        isPageTop,
        incomingEndInfo: endInfo,
        collectSourceContext,
        collectSourceFragments: options.collectSourceFragments,
        noteSeparatorHeight: options.noteSeparatorHeight,
        noteContinuationSeparatorHeight: options.noteContinuationSeparatorHeight,
        ...(options.widows === undefined ? {} : { widows: options.widows }),
        ...(options.orphans === undefined ? {} : { orphans: options.orphans })
      })
    : paginateQuireBalancedColumnPage({
        container,
        pageIndex,
        geometry: { ...geometry, columnRects },
        startIndex,
        incomingEndInfo: endInfo,
        collectSourceContext,
        collectSourceFragments: options.collectSourceFragments,
        noteSeparatorHeight: options.noteSeparatorHeight,
        noteContinuationSeparatorHeight: options.noteContinuationSeparatorHeight,
        widows: options.widows,
        orphans: options.orphans
      }, options.pageGeometry) ?? { kind: "backtrack" as const, pull: 0 };
  return { geometry, collectSourceContext, pageLeadingBand, result };
}

/**
 * Creates the page fragment of an accepted page pass.
 *
 * @param options - Drive options carrying the container and source-fragment policy.
 * @param startIndex - First item of the page.
 * @param pageIndex - Page index.
 * @param pass - Geometry, source-context policy and leading band of the pass.
 * @param result - Accepted routine result of the pass.
 * @returns Page fragment, carrying columns, separators and the note area edge of a column page.
 */
export function createQuireDrivenPageFragment(
  options: QuireMeasuredContainerPageDriveOptions,
  startIndex: number,
  pageIndex: number,
  pass: QuireDrivenPagePass,
  result: QuireDrivenAcceptedPageResult
): QuirePageFragment {
  const acceptedFragment = createQuireAcceptedPageFragment({
    container: options.container,
    pageIndex,
    geometry: pass.geometry,
    startIndex,
    result,
    collectSourceContext: pass.collectSourceContext,
    collectSourceFragments: options.collectSourceFragments,
    pageLeadingBand: pass.pageLeadingBand
  });
  return "columns" in result
    ? {
        ...acceptedFragment,
        columns: result.columns,
        ...(result.separators.length === 0 ? {} : { columnSeparators: result.separators }),
        ...(result.noteAreaBottom === undefined ? {} : { noteAreaBottom: result.noteAreaBottom })
      }
    : acceptedFragment;
}
