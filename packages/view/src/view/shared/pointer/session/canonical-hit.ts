import type { Mapping } from "@quirekit/pm";
import type { QuireDocumentRange } from "@quirekit/renderer";
import { resolveQuireHitTestSelectionTarget, type QuireViewInteractionHit } from "@quirekit/view-engine";
import type { QuireViewPointerHitTestResult } from "../../../types";
import { mapHitToDocument } from "../../paginated-facade/canonical-positions";

/**
 * Projects the positions consumed by PM before canceling preedit can move text
 * under the pointer. Keep visual owners and rectangles from the frame we hit.
 * @param pointer - Backend hit against the visible frame.
 * @param mapping - Document-to-frame steps of that same frame.
 * @returns A hit suitable for click props, selection and the fixed drag anchor.
 */
export function canonicalPointerHit(
  pointer: QuireViewPointerHitTestResult,
  mapping: Mapping | undefined
): QuireViewPointerHitTestResult {
  const hit = pointer.hitTestResult;
  if (!mapping || hit.kind === "miss") return pointer;

  const back = mapping.invert();
  const { pos, inside } = mapHitToDocument(back, { pos: hit.position.pos, inside: hit.inside });
  const { interactionHit, interactionScope, ownerSource, tableCell, tableRowOffsetSlot } = hit;
  const hitTestResult = {
    ...hit,
    position: { ...hit.position, pos },
    inside,
    ...(ownerSource?.range && { ownerSource: { ...ownerSource, range: mapRange(back, ownerSource.range) } }),
    ...(interactionScope?.source.range && { interactionScope: {
      ...interactionScope,
      source: { ...interactionScope.source, range: mapRange(back, interactionScope.source.range) }
    } }),
    ...(interactionHit && { interactionHit: mapInteraction(back, interactionHit) }),
    ...(tableCell && { tableCell: {
      ...tableCell,
      tablePos: back.map(tableCell.tablePos),
      // The origin is relative to the table, even when a preview changed an earlier cell.
      originCellPos: back.map(tableCell.tablePos + tableCell.originCellPos) - back.map(tableCell.tablePos),
      range: mapRange(back, tableCell.range)
    } }),
    ...(tableRowOffsetSlot && { tableRowOffsetSlot: {
      ...tableRowOffsetSlot, tableRange: mapRange(back, tableRowOffsetSlot.tableRange)
    } })
  };
  return { ...pointer, hitTestResult, interactionTarget: resolveQuireHitTestSelectionTarget({ hitTestResult }) };
}

/**
 * @param back - Inverse frame mapping.
 * @param range - Source interval of a selectable owner.
 * @returns Document interval excluding transient content at either boundary.
 */
function mapRange(back: Mapping, range: QuireDocumentRange): QuireDocumentRange {
  const from = back.map(range.from, 1);
  return { from, to: Math.max(from, back.map(range.to, -1)) };
}

/**
 * @param back - Inverse frame mapping.
 * @param hit - Retained target whose source can be used to create a node selection.
 * @returns Selection target facts aligned with the document hit.
 */
function mapInteraction(back: Mapping, hit: QuireViewInteractionHit): QuireViewInteractionHit {
  const source = hit.source?.range ? { ...hit.source, range: mapRange(back, hit.source.range) } : hit.source;
  if ("anchor" in hit) {
    const { anchor } = hit;
    const position = { ...anchor.position, pos: back.map(anchor.position.pos, -1) };
    return { ...hit, source, anchor: { ...anchor, position } };
  }
  if (hit.kind === "node") return { ...hit, source, pos: back.map(hit.pos) };
  if ("range" in hit) return { ...hit, source, range: mapRange(back, hit.range) };
  return { ...hit, source };
}
