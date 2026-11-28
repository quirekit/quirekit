import type { QuireDocumentRange } from "@quirekit/renderer";
import type { QuireSubLayoutQueryProducts } from "./types";

/** Caret products a sub-layout derives from every caret stop of its text, one entry per character. */
export type QuireSubLayoutCaretProducts = Pick<QuireSubLayoutQueryProducts, "caretStops" | "inputAnchors">;

/** Builder of a products object's caret arrays and, after the first read, their value. */
interface QuireLazyCaretProductsEntry {
  /** Builds the caret stops and input anchors. */
  readonly compute: () => QuireSubLayoutCaretProducts;
  /** Both arrays after the first read of either. */
  value?: QuireSubLayoutCaretProducts | undefined;
}

const lazyCaretProducts = new WeakMap<object, QuireLazyCaretProductsEntry>();

/** Document positions that bound every caret stop and input anchor of a products object. */
const positionRanges = new WeakMap<object, QuireDocumentRange>();

/**
 * @param products - Query products owning the accessor.
 * @returns Their caret arrays, computed once.
 */
function readLazyCaretProducts(products: object): QuireSubLayoutCaretProducts | undefined {
  const entry = lazyCaretProducts.get(products);
  if (entry === undefined) return undefined;
  entry.value ??= entry.compute();
  return entry.value;
}

/**
 * Getters shared by every products object. Per-object closures move V8 objects to dictionary mode.
 */
const lazyCaretDescriptors: PropertyDescriptorMap = {
  caretStops: {
    enumerable: true,
    /** @returns Caret stops of the owning products. */
    get(this: object) { return readLazyCaretProducts(this)?.caretStops ?? []; }
  },
  inputAnchors: {
    enumerable: true,
    /** @returns Input anchors of the owning products. */
    get(this: object) { return readLazyCaretProducts(this)?.inputAnchors ?? []; }
  }
};

/**
 * Assembles query products whose caret stops and input anchors are built on first read.
 *
 * Caret products hold several objects per character and are read only when an interaction queries the cell, while
 * every cell of a document is laid out and paginated. Both arrays come from one computation, cached on first read of
 * either. The properties stay enumerable, so spreads, structured clones and equality checks still read them.
 *
 * @param eager - Selection rectangles and hit targets, cheap enough to keep ready.
 * @param compute - Builds the caret stops and input anchors.
 * @returns Query products.
 */
export function createQuireSubLayoutQueryProductsWithLazyCarets(
  eager: Pick<QuireSubLayoutQueryProducts, "selectionRects" | "hitTargets">,
  compute: () => QuireSubLayoutCaretProducts,
  positionRange?: QuireDocumentRange | undefined
): QuireSubLayoutQueryProducts {
  const products = { selectionRects: eager.selectionRects, hitTargets: eager.hitTargets } as QuireSubLayoutQueryProducts;
  lazyCaretProducts.set(products, { compute });
  if (positionRange !== undefined) positionRanges.set(products, positionRange);
  return Object.defineProperties(products, lazyCaretDescriptors);
}

/**
 * Reads the document positions that bound a products object's caret stops and input anchors.
 *
 * Projections and clips only drop or move products, never change their positions, so a
 * derived products object passes on its source's range.
 *
 * @param products - Query products.
 * @returns Inclusive position bounds, or undefined when unknown.
 */
export function readQuireSubLayoutQueryPositionRange(products: QuireSubLayoutQueryProducts): QuireDocumentRange | undefined {
  return positionRanges.get(products);
}

/**
 * Tells whether a products object may hold caret stops or input anchors at a position.
 *
 * Position queries skip products that cannot, so they do not build every cell's caret products.
 *
 * @param products - Query products.
 * @param position - Document position.
 * @returns False only when the products are known not to reach the position.
 */
export function mayQuireSubLayoutQueryProductsReach(products: QuireSubLayoutQueryProducts, position: number): boolean {
  const range = positionRanges.get(products);
  return range === undefined || (position >= range.from && position <= range.to);
}

/**
 * Joins position bounds of several products.
 *
 * @param ranges - Bounds to join; one undefined bound makes the join unknown.
 * @returns Joined bounds, or undefined.
 */
export function joinQuireSubLayoutQueryPositionRanges(
  ranges: Iterable<QuireDocumentRange | undefined>
): QuireDocumentRange | undefined {
  let from = Number.POSITIVE_INFINITY, to = Number.NEGATIVE_INFINITY;
  for (const range of ranges) {
    if (range === undefined) return undefined;
    from = Math.min(from, range.from);
    to = Math.max(to, range.to);
  }
  return from <= to ? { from, to } : { from: 0, to: -1 };
}
