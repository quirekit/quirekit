import { intersectQuireRects } from "@quirekit/renderer";
import type { QuireTableLayoutSnapshot } from "../../../table";
import type { QuireLayoutBox, QuireLayoutContainer } from "../../../types";
import { unionQuireRects } from "@quirekit/layout/pagination";
import { resolveQuireProjectionOccurrence } from "../occurrence";
import { clipQuireRectToSourceFlowRect, intersectQuireSourceFlowClips } from "@quirekit/layout/pagination";
import { unionQuireTableFragmentRange } from "../split-box/union";
import { projectQuireTableBodyToPage } from "../table-body";
import { resolveQuireTablePartSourceId } from "../table/part-ids";
import { translateQuireRect, translateQuireTableLayoutSnapshot } from "../translate";
import { createProjectedLayoutBoxBase } from "./box";
import type { QuireFlowClipLayoutBoxProjectionOptions } from "./types";

/**
 * Projects an already measured table into the band accepted by its parent.
 *
 * @param box - Source table container with one layout box per cell.
 * @param sourceTable - Original grid, row, cell, and hit geometry.
 * @param options - Parent clip and its translation onto the physical page.
 * @param projectChild - Recursive projection for an accepted cell's child flow.
 * @returns A page-local table occurrence, or no boxes outside the parent clip.
 */
export function projectQuireTableToParentFlowClip(
  box: QuireLayoutContainer,
  sourceTable: QuireTableLayoutSnapshot,
  options: QuireFlowClipLayoutBoxProjectionOptions,
  projectChild: (options: QuireFlowClipLayoutBoxProjectionOptions) => readonly QuireLayoutBox[]
): readonly QuireLayoutContainer[] {
  const { projection, rectClip } = options;
  const flowClip = rectClip === undefined
    ? options.flowClip
    : intersectQuireSourceFlowClips(options.flowClip, {
        top: rectClip.y,
        bottom: rectClip.y + rectClip.height
      });
  if (flowClip === null) return [];

  // The parent has already accepted this source-flow band. Slice table chrome
  // and interaction geometry in that space before translating the occurrence.
  const body = projectQuireTableBodyToPage({
    table: sourceTable,
    pageRange: projection.page.range,
    flowClip,
    projection
  });
  const sourceRect = unionQuireRects([...body.rows.map(row => row.rect), ...body.cells.map(cell => cell.rect)]);
  if (sourceRect === null) return [];
  const visible = clipQuireRectToSourceFlowRect(sourceRect, flowClip, rectClip);
  if (visible === null) return [];
  const id = options.id ?? `${box.id}${options.suffix}`;
  const table = translateQuireTableLayoutSnapshot({
    ...sourceTable,
    ...body,
    fragmentId: id,
    geometryId: id,
    rect: sourceRect
  }, projection);
  const occurrence = resolveQuireProjectionOccurrence(projection);
  const sourceCells = new Map(box.children.map(child => [child.id, child]));

  // The clip and its child must name the same cell occurrence. Project deeper
  // content only through that cell's accepted band and the inherited clip.
  const children: QuireLayoutBox[] = [];
  for (const cell of body.cells) {
    const source = sourceCells.get(resolveQuireTablePartSourceId(cell.id, occurrence));
    if (source === undefined) continue;
    const shift = cell.contentShift ?? 0;
    const contentRect = {
      ...cell.contentRect,
      y: cell.contentRect.y - shift,
      height: cell.cellSourceFlowHeight ?? cell.contentRect.height
    };
    const cellClip = rectClip === undefined
      ? contentRect
      : intersectQuireRects(contentRect, { ...rectClip, y: rectClip.y - shift });
    if (cellClip === null) continue;

    children.push(...projectChild({
      box: source,
      projection: shift === 0 ? projection : { ...projection, dy: projection.dy + shift },
      flowClip: { top: cellClip.y, bottom: cellClip.y + cellClip.height },
      rectClip: cellClip,
      retainPartialText: options.retainPartialText || cell.clipsOverflow,
      suffix: options.suffix,
      id: cell.id
    }));
  }

  const base = createProjectedLayoutBoxBase({
    ...options,
    id,
    range: unionQuireTableFragmentRange(table),
    rect: translateQuireRect(visible, projection),
    flowClip
  });
  return [{ ...base, table, children }];
}
