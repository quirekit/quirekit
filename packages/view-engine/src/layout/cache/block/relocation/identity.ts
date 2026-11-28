import type { QuireInlineSourceAnchor } from "@quirekit/layout/inline";

/**
 * Moves an id owned by a block to the block's current id.
 *
 * Fragments and source anchors of a block carry ids prefixed by the block id,
 * which is path-based and changes when a sibling is inserted or removed ahead
 * of the block.
 *
 * @param id - Id of a product the block owns.
 * @param fromId - Block id the product was created under.
 * @param toId - Current block id.
 * @returns The id under the current block id; ids that do not carry the block id are returned unchanged.
 */
export function rebaseQuireBlockOwnedId(id: string, fromId: string, toId: string): string {
  return fromId !== toId && id.length > fromId.length && id.charCodeAt(fromId.length) === 58 && id.startsWith(fromId)
    ? `${toId}${id.slice(fromId.length)}`
    : id;
}

/**
 * Moves source anchors to another document position and block id.
 *
 * @param anchors - Anchors of a block at the position and id they were created under.
 * @param delta - Current minus recorded document position.
 * @param fromId - Block id embedded in the anchor ids.
 * @param toId - Current block id.
 * @returns Anchors at the current position and id; the input when nothing moved.
 */
export function rebaseQuireInlineSourceAnchors(
  anchors: readonly QuireInlineSourceAnchor[],
  delta: number,
  fromId: string,
  toId: string
): readonly QuireInlineSourceAnchor[] {
  if (anchors.length === 0 || (delta === 0 && fromId === toId)) return anchors;
  return anchors.map((anchor) => ({
    ...anchor,
    id: rebaseQuireBlockOwnedId(anchor.id, fromId, toId),
    range: { from: anchor.range.from + delta, to: anchor.range.to + delta },
    position: { ...anchor.position, pos: anchor.position.pos + delta }
  }));
}
