import type { Node } from "@quirekit/pm-model";
import type { Delta } from "../types";

/** Reason given for a change carrying a number JSON cannot represent. */
export const NON_FINITE = "non-finite-number";

/** Reason given for a change that leaves half of a surrogate pair in the text. */
export const LONE_SURROGATE = "lone-surrogate";

const LONE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/u;

/**
 * Tells whether a change carries `NaN` or an infinity in inserted attributes
 * or patches. JSON turns them into `null`, so members would hold different
 * documents after the change crossed the wire.
 *
 * @param delta - Change.
 * @returns Whether a non-finite number occurs.
 */
export function hasNonFiniteNumber(delta: Delta): boolean {
  if (delta.root !== undefined && nonFinite(delta.root)) return true;
  return delta.ops.some((op) => "insert" in op ? op.insert.some((token) => token.k !== "x" && nonFinite(token.a)) : "retain" in op && op.patch !== undefined && nonFinite(op.patch));
}

/**
 * Searches a value for non-finite numbers.
 *
 * @param value - Value.
 * @returns Whether one occurs.
 */
function nonFinite(value: unknown): boolean {
  if (typeof value === "number") return !Number.isFinite(value);
  if (Array.isArray(value)) return value.some(nonFinite);
  return typeof value === "object" && value !== null && Object.values(value).some(nonFinite);
}

/**
 * Tells whether the text a change touched holds half of a surrogate pair.
 * Only the changed range and one unit on each side are read.
 *
 * @param doc - Document after the change.
 * @param delta - Change.
 * @returns Whether a lone surrogate occurs there.
 */
export function leavesLoneSurrogate(doc: Node, delta: Delta): boolean {
  let pos = 0, from = Number.POSITIVE_INFINITY, to = Number.NEGATIVE_INFINITY;
  for (const op of delta.ops) {
    if ("retain" in op) { pos += op.retain; continue; }
    from = Math.min(from, pos);
    if ("insert" in op) pos += op.insert.length;
    to = Math.max(to, pos);
  }
  if (from > to) return false;
  const start = Math.max(0, from - 1), end = Math.min(doc.content.size, to + 1);
  return LONE.test(doc.textBetween(start, end, "\n", "\n"));
}
