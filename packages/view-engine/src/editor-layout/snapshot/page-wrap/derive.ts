import { resolveQuireInlineExclusionGeometry, translateQuireInlineExclusionGeometry } from "@quirekit/layout/inline";
import type { QuireInlineSourcePlacementDeclaration, QuirePagePlacementRecord } from "@quirekit/layout/inline";
import { containsQuireDocumentRange } from "@quirekit/renderer";
import type { QuireLayoutBox, QuireLayoutContainer } from "../../../layout/engine/types";
import type { QuireBlockFlowExclusion, QuireBlockFlowExclusionBand } from "../../../layout/engine/block-types";
import { compileQuireInlineVisualPlacement } from "@quirekit/layout/inline";
import { compileQuireInlineSourceVisualOccurrences } from "../../../layout/engine/pagination/projection/anchor-occurrence";
import { resolveQuireProjectionOccurrence } from "../../../layout/engine/pagination/projection/occurrence";
import { createQuirePageBodyProjections } from "../../../layout/engine/pagination/projection/page";
import { createQuireBlockFlowSlotSignature, resolveQuireBlockFlowRowSlots } from "../../../layout/engine/flow-exclusion/slots";
import { expandQuireTextblockExclusionRect } from "../../prosemirror/textblock/flow-exclusion/slots";
import type { SectionLayoutSource } from "../sections/types";
import type { QuirePageWrapFeedback, QuirePageWrapSlots } from "./types";

/** @param placement - Neutral placement declaration. @returns Whether an anchored object removes text space. */
export function isQuireAnchoredExclusion(placement: QuireInlineSourcePlacementDeclaration): boolean {
  return placement.layoutMode === "anchored" && placement.flowExclusion.kind !== "none";
}

/** @param placement - Neutral placement declaration. @returns Whether page feedback is needed instead of the admitted local paragraph path. */
export function requiresQuirePageWrap(placement: QuireInlineSourcePlacementDeclaration): boolean {
  return isQuireAnchoredExclusion(placement)
    && (placement.constrainToRegion || placement.inlinePlacement.reference !== "column"
      || placement.blockPlacement.kind !== "offset" || placement.blockPlacement.reference !== "paragraph");
}

/**
 * Projects exact page-owned exclusions back into the source flow for shaping,
 * and bounds paragraph-owned sibling exclusions to the page holding their object.
 * @param source - Complete measured flow and accepted pagination.
 * @returns Paragraph-local slots and page bands independent of the mounted viewport.
 */
export function deriveQuirePageWrapFeedback(source: SectionLayoutSource): QuirePageWrapFeedback {
  const document = source.compilation.document;
  const capabilities = new Map(document.sourceCapabilities?.filter(item => item.status === "resolved"
    && isQuireAnchoredExclusion(item.placement)).map(item => [item.sourceAnchorId, item]));
  const bands = new Map<string, QuireBlockFlowExclusionBand>(), slots = new Map<number, QuirePageWrapSlots>();
  const placements = new Map<string, QuirePagePlacementRecord>();
  if (!capabilities.size || !source.paginationPageGeometry) return { slots, bands, placements };
  const anchors = document.anchors.filter(anchor => capabilities.has(anchor.sourceAnchorId));
  // The feedback needs exact anchor occurrences, not full text, hit targets or
  // retained paint products, and only on the pages holding these anchors.
  const pages = source.paginatedDocument.pages.filter(page => anchors.some(anchor => containsQuireDocumentRange(page.range, anchor.range)));
  const projections = createQuirePageBodyProjections(document.children, pages, document.rect.x);
  const projected = compileQuireInlineSourceVisualOccurrences({
    anchors,
    projections: projections.map(projection => ({ pageIndex: projection.page.pageIndex,
      sourceRange: projection.page.range, visualInstanceId: `page:${resolveQuireProjectionOccurrence(projection)}`,
      columnRect: projection.page.bodyRect, marginRect: projection.marginRect ?? projection.page.bodyRect,
      pageRect: projection.page.pageRect, dx: projection.dx, dy: projection.dy })), mode: "complete"
  });
  const exclusions: QuireBlockFlowExclusion[] = [], banded = new Set<string>();
  for (const anchor of projected.anchors) {
    const capability = capabilities.get(anchor.sourceAnchorId);
    if (capability?.status !== "resolved" || anchor.occurrence.kind !== "page" || anchor.owner.region.kind !== "body") continue;
    const intent = capability.placement.flowExclusion, pageIndex = anchor.occurrence.pageIndex;
    if (intent.kind === "none") continue;
    const placed = compileQuireInlineVisualPlacement({ ...anchor, ownerRegionKind: anchor.owner.region.kind }, capability.placement);
    if (placed.status !== "resolved") continue;
    const expanded = expandQuireTextblockExclusionRect({ rect: placed.placement.rect, clearance: intent.clearance });
    if (!requiresQuirePageWrap(capability.placement)) {
      // The paragraph's sibling flow places this exclusion without page edges. When it reaches past the
      // page's source-flow rows [sourceFlowY, sourceFlowY + sourceFlowHeight), bound it relative to its own top.
      const owner = projections.find(item => item.page.pageIndex === pageIndex && containsQuireDocumentRange(item.page.range, anchor.range));
      if (banded.has(anchor.sourceAnchorId) || owner?.page.sourceFlowY === undefined || owner.page.sourceFlowHeight === undefined) continue;
      banded.add(anchor.sourceAnchorId);
      const start = owner.page.sourceFlowY - (expanded.y - owner.dy), end = start + owner.page.sourceFlowHeight;
      if (start > 1e-6 || end < expanded.height - 1e-6) bands.set(anchor.sourceAnchorId, { start, end });
      continue;
    }
    const geometry = resolveQuireInlineExclusionGeometry(placed.placement.rect, intent), page = anchor.placementReferences.page;
    if (page && !placements.has(anchor.sourceAnchorId)) placements.set(anchor.sourceAnchorId,
      { pageIndex, x: placed.placement.rect.x - page.x, y: placed.placement.rect.y - page.y });
    for (const projection of projections) {
      if (projection.page.pageIndex !== pageIndex) continue;
      const body = projection.page.bodyRect;
      const x = Math.max(body.x, expanded.x), y = Math.max(body.y, expanded.y);
      const right = Math.min(body.x + body.width, expanded.x + expanded.width);
      const bottom = Math.min(body.y + body.height, expanded.y + expanded.height);
      if (right <= x || bottom <= y) continue;
      exclusions.push({ sourceAnchorId: anchor.sourceAnchorId, objectId: capability.placement.objectId,
        rect: { x: x - projection.dx, y: y - projection.dy, width: right - x, height: bottom - y },
        geometry: translateQuireInlineExclusionGeometry(geometry, -projection.dx, -projection.dy) });
    }
  }
  /** @param box - Source-flow body box; providers retain their independent scope. */
  function visit(box: QuireLayoutBox): void {
    if (box.table || box.viewRegion && box.viewRegion.kind !== "body") return;
    const service = box.textFlowReflow;
    if (service) {
      const local = exclusions.filter(item => item.rect.y < box.rect.y + box.rect.height
        && item.rect.y + item.rect.height > box.rect.y).map(item => ({ ...item,
        rect: { ...item.rect, x: item.rect.x - box.rect.x, y: item.rect.y - box.rect.y },
        geometry: translateQuireInlineExclusionGeometry(item.geometry, -box.rect.x, -box.rect.y) }));
      if (local.length) {
        const count = Math.max(...local.map(item => Math.ceil((item.rect.y + item.rect.height) / service.lineHeight)));
        const rows = Array.from({ length: Math.max(0, count) }, (_, row) => resolveQuireBlockFlowRowSlots(box.rect.width, service.lineHeight, row, local));
        if (rows.some(row => row.length !== 1 || row[0]?.x !== 0 || row[0]?.width !== box.rect.width)) {
          slots.set(box.range.from, { rows, signature: createQuireBlockFlowSlotSignature(rows) });
        }
      }
    }
    for (const child of "children" in box ? (box as QuireLayoutContainer).children : []) visit(child);
  }
  if (exclusions.length) for (const child of document.children) visit(child);
  return { slots, bands, placements };
}
