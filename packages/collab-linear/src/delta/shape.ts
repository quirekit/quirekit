import { sameAttrs } from "../tokens/decode";
import type { ShapeItem, Token } from "../types";

/**
 * Describes removed tokens as a deletion shape.
 *
 * @param tokens - Removed tokens.
 * @returns Shape with character runs counted.
 */
export function shapeOf(tokens: readonly Token[]): ShapeItem[] {
  const shape: ShapeItem[] = [];
  for (const token of tokens) {
    if (token.k === "c") appendCount(shape, 1);
    else shape.push(token);
  }
  return shape;
}

/**
 * Concatenates two shapes.
 *
 * @param left - Earlier part.
 * @param right - Later part.
 * @returns Combined shape.
 */
export function joinShapes(left: readonly ShapeItem[], right: readonly ShapeItem[]): ShapeItem[] {
  const shape = [...left];
  for (const item of right) {
    if (typeof item === "number") appendCount(shape, item);
    else shape.push(item);
  }
  return shape;
}

/**
 * Takes the part of a shape covering token offsets `[start, end)`.
 *
 * @param shape - Shape.
 * @param start - First offset.
 * @param end - Offset after the last.
 * @returns Part of the shape.
 */
export function sliceShape(shape: readonly ShapeItem[], start: number, end: number): ShapeItem[] {
  const out: ShapeItem[] = [];
  let at = 0;
  for (const item of shape) {
    const length = typeof item === "number" ? item : 1;
    const from = Math.max(start, at), to = Math.min(end, at + length);
    if (from < to) {
      if (typeof item === "number") appendCount(out, to - from);
      else out.push(item);
    }
    at += length;
    if (at >= end) break;
  }
  return out;
}

/**
 * Lists the boundary and leaf tokens of a shape with their offsets.
 *
 * @param shape - Shape.
 * @returns Offset and token of each non-character item.
 */
export function shapeTokens(shape: readonly ShapeItem[]): [number, Exclude<ShapeItem, number>][] {
  const out: [number, Exclude<ShapeItem, number>][] = [];
  let at = 0;
  for (const item of shape) {
    if (typeof item === "number") at += item;
    else out.push([at++, item]);
  }
  return out;
}

/**
 * Compares two shapes.
 *
 * @param left - First shape.
 * @param right - Second shape.
 * @returns Whether both describe the same tokens.
 */
export function sameShape(left: readonly ShapeItem[], right: readonly ShapeItem[]): boolean {
  return left.length === right.length && left.every((item, index) => {
    const other = right[index]!;
    if (typeof item === "number" || typeof other === "number") return item === other;
    if (item.k !== other.k) return false;
    if (item.k === "x") return true;
    return item.t === (other as typeof item).t && sameAttrs(item.a, (other as typeof item).a);
  });
}

/**
 * Adds a character count, merging it into a trailing count.
 *
 * @param shape - Shape to extend.
 * @param count - Characters.
 */
function appendCount(shape: ShapeItem[], count: number): void {
  const last = shape[shape.length - 1];
  if (typeof last === "number") shape[shape.length - 1] = last + count;
  else shape.push(count);
}
