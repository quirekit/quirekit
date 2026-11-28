import type { QuirePoint, QuireRect } from "@quirekit/renderer";
import {
  isQuireVerticalWritingMode,
  mapQuireLogicalRect,
  mapQuirePhysicalPoint,
  resolveQuireWritingModeFrame,
  translateQuireWritingModeFrame
} from "./frame";
import type { QuireWritingMode, QuireWritingModeFrame } from "./types";

/**
 * Interaction product (caret stop, selection rectangle, hit target or input
 * anchor) whose geometry may lie in a vertical flow's logical frame.
 */
export interface QuireWritingModeProduct {
  /** Frame of the vertical flow the geometry lies in; absent for document coordinates. */
  readonly writingModeFrame?: QuireWritingModeFrame | undefined;
}

/** Product arrays of one interaction query surface. */
interface QuireWritingModeProductSet {
  /** Line rectangles. */
  readonly selectionRects: readonly object[];
  /** Caret stops. */
  readonly caretStops: readonly object[];
  /** Hit targets. */
  readonly hitTargets: readonly object[];
  /** Input anchors. */
  readonly inputAnchors: readonly object[];
}

/**
 * Resolves the frame of a vertical content rectangle.
 *
 * @param physical - Content rectangle in document coordinates.
 * @param mode - Writing mode of the content.
 * @returns Frame for vertical content, undefined for horizontal content.
 */
export function resolveQuireContentWritingModeFrame(
  physical: QuireRect,
  mode: QuireWritingMode | null | undefined
): QuireWritingModeFrame | undefined {
  return isQuireVerticalWritingMode(mode) ? resolveQuireWritingModeFrame(physical, mode) : undefined;
}

/**
 * Marks every product of a query surface as lying in one logical frame.
 *
 * Products keep logical geometry, so line grouping and caret ordering work as
 * in horizontal text; consumers project points in and rectangles out.
 *
 * @param products - Products created from logical layout.
 * @param frame - Frame of the vertical flow, or undefined for horizontal flow.
 * @returns The same surface with the frame on every product.
 */
export function attachQuireWritingModeFrame<Products extends QuireWritingModeProductSet>(
  products: Products,
  frame: QuireWritingModeFrame | undefined
): Products {
  if (frame === undefined) return products;
  const mark = <Item extends object>(items: readonly Item[]) => items.map((item) => ({ ...item, writingModeFrame: frame }));
  return {
    ...products,
    selectionRects: mark(products.selectionRects),
    caretStops: mark(products.caretStops),
    hitTargets: mark(products.hitTargets),
    inputAnchors: mark(products.inputAnchors)
  };
}

/**
 * Moves a product's frame with the product when its geometry is translated.
 *
 * @param product - Product whose own geometry the caller has translated.
 * @param dx - Horizontal translation.
 * @param dy - Vertical translation.
 * @returns Product with its frame translated alike.
 */
export function translateQuireWritingModeProduct<Product extends QuireWritingModeProduct>(
  product: Product,
  dx: number,
  dy: number
): Product {
  const frame = product.writingModeFrame;
  return frame === undefined ? product : { ...product, writingModeFrame: translateQuireWritingModeFrame(frame, dx, dy) };
}

/**
 * Brings a document point into a product's coordinate space.
 *
 * @param product - Product whose geometry is compared with the point.
 * @param point - Point in document coordinates.
 * @returns Point in the product's coordinates.
 */
export function toQuireProductPoint(product: QuireWritingModeProduct, point: QuirePoint): QuirePoint {
  return product.writingModeFrame === undefined ? point : mapQuirePhysicalPoint(product.writingModeFrame, point);
}

/**
 * Brings a rectangle in a product's coordinate space out to document coordinates.
 *
 * @param product - Product that owns the rectangle.
 * @param rect - Rectangle in the product's coordinates.
 * @returns Rectangle in document coordinates.
 */
export function toQuireDocumentRect(product: QuireWritingModeProduct, rect: QuireRect): QuireRect {
  return product.writingModeFrame === undefined ? rect : mapQuireLogicalRect(product.writingModeFrame, rect);
}

/**
 * Reports whether two products lie in the same vertical flow.
 *
 * @param left - First product.
 * @param right - Second product.
 * @returns Whether both carry frames over the same physical content rectangle.
 */
export function isSameQuireWritingModeFlow(left: QuireWritingModeProduct, right: QuireWritingModeProduct): boolean {
  const a = left.writingModeFrame?.physical;
  const b = right.writingModeFrame?.physical;
  return a !== undefined && b !== undefined && a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;
}
