import { childrenOf, tagOf } from "../decode/nodes";
import type { OmmlElement, OmmlNode } from "../types";

/** Start and end of one range mark share an id; either may lie outside the formula. */
const rangeMark = /^(w:(?:bookmark|commentRange|perm|moveFromRange|moveToRange|customXml\w*Range))(Start|End)$/u;

/**
 * Collects range marks by kind, side and id.
 * @param nodes - Nodes to search.
 * @param found - Receives the marks.
 * @returns `found`.
 */
function rangeMarks(nodes: readonly OmmlNode[], found = new Map<string, OmmlElement>()): Map<string, OmmlElement> {
  for (const node of nodes) {
    const tag = tagOf(node);
    if (tag === undefined) continue;
    if (rangeMark.test(tag)) found.set(`${tag} ${(node as { ":@"?: Record<string, string> })[":@"]?.["@_w:id"] ?? ""}`, node as OmmlElement);
    else rangeMarks(childrenOf(node), found);
  }
  return found;
}

/**
 * Puts back range marks whose other half still exists, so no range is left open.
 * @param before - Original formula content.
 * @param after - Merged formula content.
 * @returns Content with lost starts at its beginning and lost ends at its end.
 */
export function restoreRanges(before: readonly OmmlNode[], after: readonly OmmlNode[]): readonly OmmlNode[] {
  const original = rangeMarks(before), kept = rangeMarks(after);
  const starts: OmmlNode[] = [], ends: OmmlNode[] = [];
  for (const [key, node] of original) {
    if (kept.has(key)) continue;
    const [, , side] = rangeMark.exec(tagOf(node)!)!;
    const partner = side === "Start" ? key.replace("Start ", "End ") : key.replace("End ", "Start ");
    // Both halves inside and both gone: the marked content was deleted.
    if (original.has(partner) && !kept.has(partner)) continue;
    (side === "Start" ? starts : ends).push(node);
  }
  return starts.length + ends.length === 0 ? after : [...starts, ...after, ...ends];
}
