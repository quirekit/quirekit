import type { Node as PMNode, ResolvedPos } from "@quirekit/pm";

/**
 * Node spec field naming an inline leaf that only marks a position, such as one end of a range: it paints nothing and
 * takes no space, so the caret and deletion pass over it and it moves with the text around it.
 */
export const QUIRE_POSITION_ANCHOR_SPEC = "quirePositionAnchor";

/**
 * @param node - A node.
 * @returns Whether it is an inline leaf that only marks a position.
 */
export function isQuirePositionAnchor(node: PMNode): boolean {
  return node.isInline && node.isLeaf && node.type.spec[QUIRE_POSITION_ANCHOR_SPEC] === true;
}

/**
 * @param $pos - A position.
 * @param side - Which edge of its parent.
 * @returns Whether only position anchors lie between it and that edge of its parent.
 */
export function isAtParentEdge($pos: ResolvedPos, side: "start" | "end"): boolean {
  const parent = $pos.parent;
  if ($pos.textOffset > 0) return false;
  const index = $pos.index();
  if (side === "start") {
    for (let at = 0; at < index; at += 1) if (!isQuirePositionAnchor(parent.child(at))) return false;
    return true;
  }
  for (let at = index; at < parent.childCount; at += 1) if (!isQuirePositionAnchor(parent.child(at))) return false;
  return true;
}

/**
 * @param $pos - A position.
 * @param direction - Which way to look.
 * @returns The position past the position anchors right next to it on that side, within its parent.
 */
export function skipPositionAnchors($pos: ResolvedPos, direction: "backward" | "forward"): number {
  if ($pos.textOffset > 0) return $pos.pos;
  const parent = $pos.parent;
  let pos = $pos.pos;
  if (direction === "backward") {
    for (let at = $pos.index() - 1; at >= 0 && isQuirePositionAnchor(parent.child(at)); at -= 1) pos -= parent.child(at).nodeSize;
  } else {
    for (let at = $pos.index(); at < parent.childCount && isQuirePositionAnchor(parent.child(at)); at += 1) pos += parent.child(at).nodeSize;
  }
  return pos;
}

/**
 * @param $pos - A position in a textblock.
 * @param direction - Which way the caret or a deletion goes, as `EditorView.endOfTextblock` names it.
 * @returns Whether going that way leaves the parent: Backspace and Delete pass over position anchors, arrows do not.
 */
export function isAtTextblockEdge($pos: ResolvedPos, direction: string): boolean {
  if (direction === "backward") return isAtParentEdge($pos, "start");
  if (direction === "forward") return isAtParentEdge($pos, "end");
  return direction === "left" || direction === "up" ? $pos.parentOffset === 0 : $pos.parentOffset === $pos.parent.content.size;
}

/**
 * @param $pos - A collapsed caret.
 * @param direction - Which way one unit is deleted.
 * @returns Where the deleted unit starts, past the position anchors beside the caret, which stay; null when only
 *   anchors lie between the caret and the edge of its parent.
 */
export function deletionStart($pos: ResolvedPos, direction: "backward" | "forward"): number | null {
  const at = skipPositionAnchors($pos, direction);
  return at !== $pos.pos && isAtParentEdge($pos.doc.resolve(at), direction === "backward" ? "start" : "end") ? null : at;
}
