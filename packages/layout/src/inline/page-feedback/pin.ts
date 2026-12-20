import type { QuireInlineSourcePlacementDeclaration } from "../source-placement";
import type { QuireInlineSourceCapabilitySidecar } from "../source-capability/types";
import type { QuirePagePlacementRecord, QuirePagePlacementRecords } from "./types";

/**
 * Finds objects whose page position swings between feedback passes.
 *
 * An object placed relative to its own anchor character, or to a column that
 * balancing chooses after wrap, can move every time its wrap reshapes the text
 * that positions it. A move that turns back toward the position two passes
 * earlier marks such a swing, as does any move inside a pass sequence that
 * repeats an earlier state; objects pushed one way by earlier wrap keep moving
 * forward and stay free. A swinging object is held where the latest pass put
 * it, which matches the wrap derived from that pass.
 *
 * @param history - Placements recorded by each pass since the last pin, oldest first.
 * @param cycleStart - Index of the pass whose state the latest pass repeats, if any.
 * @returns Page positions to hold, by source-anchor id.
 */
export function resolveQuireCyclingPagePlacements(history: readonly QuirePagePlacementRecords[],
  cycleStart?: number): Map<string, QuirePagePlacementRecord> {
  const pins = new Map<string, QuirePagePlacementRecord>();
  const ids = new Set(history.flatMap(pass => [...pass.keys()]));
  const cycle = cycleStart === undefined ? [] : history.slice(cycleStart);
  for (const id of ids) {
    const [first, second, third] = history.slice(-3).map(pass => pass.get(id));
    const moved = distance(first, second);
    const reversed = history.length >= 3 && moved > 0.01 && distance(second, third) > 0.01 && distance(first, third) < moved;
    const held = [...history].reverse().find(pass => pass.has(id))?.get(id);
    if (held && (reversed || cycle.some(pass => distance(pass.get(id), cycle[0]!.get(id)) > 0.01))) pins.set(id, held);
  }
  return pins;
}

/**
 * Replaces an object's placement intent with a fixed position on its page.
 *
 * @param placement - Authored placement declaration.
 * @param pin - Accepted page position.
 * @returns Declaration placed by page offsets, so paint and wrap read one position.
 */
export function pinQuireInlineSourcePlacement(placement: QuireInlineSourcePlacementDeclaration,
  pin: QuirePagePlacementRecord): QuireInlineSourcePlacementDeclaration {
  // A held position is logical, so a placement authored on a turned page drops its physical reading.
  return { ...placement, pageTurn: undefined, inlinePlacement: { kind: "offset", reference: "page", offset: pin.x },
    blockPlacement: { kind: "offset", reference: "page", offset: pin.y } };
}

/**
 * Places every pinned object of a capability list by its held page position.
 *
 * @param capabilities - Source capabilities of one block.
 * @param pins - Held page positions by source-anchor id.
 * @returns The same list when nothing is pinned, otherwise a copy with pinned placements.
 */
export function pinQuireSourceCapabilities<TCapability extends QuireInlineSourceCapabilitySidecar>(
  capabilities: readonly TCapability[], pins: QuirePagePlacementRecords | undefined): readonly TCapability[] {
  if (!pins?.size || !capabilities.some(item => pins.has(item.sourceAnchorId))) return capabilities;
  return capabilities.map(item => {
    const pin = pins.get(item.sourceAnchorId);
    return pin && item.status === "resolved" ? { ...item, placement: pinQuireInlineSourcePlacement(item.placement, pin) } : item;
  });
}

/** @param left - Placement in one pass. @param right - Placement in another pass. @returns Distance between them; infinite across pages or when either is absent. */
function distance(left: QuirePagePlacementRecord | undefined, right: QuirePagePlacementRecord | undefined): number {
  if (left === undefined || right === undefined) return left === right ? 0 : Infinity;
  return left.pageIndex === right.pageIndex ? Math.hypot(left.x - right.x, left.y - right.y) : Infinity;
}
