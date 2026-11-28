import type { Node } from "@quirekit/pm-model";
import { mapForward } from "../client/positions/positions";
import type { Delta } from "../types";
import type { LinearTarget, LocatedTarget } from "./types";

/** Characters around the original position searched for the quote when the log no longer reaches it. */
const NEARBY = 2_000;

/**
 * Carries a record's `linear-position` anchor to the current document
 * (11.3), only when a record is clicked: along the log while it reaches the
 * anchor's version, otherwise by the quote near the old position. A quote
 * found more than once there is not taken for the original place.
 *
 * @param target - Anchor value.
 * @param quote - Text near the target, if the record kept one.
 * @param generation - Current generation; another generation's anchors do not resolve.
 * @param changes - Changes after the anchor's version, in order, or null when the log no longer holds them.
 * @param doc - Current document.
 * @returns Located range and how sure it is.
 */
export function locateTarget(target: LinearTarget, quote: string | undefined, generation: string, changes: readonly Delta[] | null, doc: Node): LocatedTarget {
  if (target.generation !== generation) return { status: "unavailable" };
  if (changes !== null) {
    let from = target.from, to = target.to;
    for (const delta of changes) { from = mapForward(delta, from, 1); to = mapForward(delta, to, -1); }
    if (to < from || (to === from && target.to > target.from)) return { status: "deleted", from, to: from };
    return { status: "exact", from, to };
  }
  if (quote === undefined || quote === "") return { status: "unavailable" };
  const start = Math.max(0, target.from - NEARBY), end = Math.min(doc.content.size, target.to + NEARBY);
  const hits: number[] = [];
  doc.nodesBetween(start, end, (node, pos) => {
    if (!node.isText) return true;
    for (let index = node.text!.indexOf(quote); index >= 0 && hits.length < 2; index = node.text!.indexOf(quote, index + 1)) hits.push(pos + index);
    return hits.length < 2;
  });
  return hits.length === 1 ? { status: "approximate", from: hits[0]!, to: hits[0]! + quote.length } : { status: "unavailable" };
}
