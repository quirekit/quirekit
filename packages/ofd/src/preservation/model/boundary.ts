import type { OFDBox } from "../../model/types";
import { OFDSourceError } from "../error";

/**
 * Parses and validates an existing OFD boundary without quantizing its numbers.
 * @param value - Decoded Boundary value.
 * @returns Immutable numeric boundary.
 */
export function parseSourceBoundary(value: string): OFDBox {
  const tokens = value.trim().split(/\s+/u);

  if (
    tokens.length !== 4 ||
    tokens.some(token => !/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/iu.test(token))
  ) {
    throw new OFDSourceError(`Invalid OFD Boundary: ${value}`);
  }

  const [x, y, width, height] = tokens.map(Number) as [number, number, number, number];
  return copySourceBoundary({ x, y, width, height });
}

/**
 * Validates and copies an untrusted boundary assignment.
 * @param box - Candidate boundary.
 * @returns A frozen independent value.
 */
export function copySourceBoundary(box: OFDBox): OFDBox {
  if (
    !box ||
    ![box.x, box.y, box.width, box.height].every(
      value => typeof value === "number" && Number.isFinite(value)
    ) ||
    box.width < 0 ||
    box.height < 0
  ) {
    throw new OFDSourceError("Boundary values must be finite with non-negative dimensions.");
  }
  return Object.freeze({ x: box.x, y: box.y, width: box.width, height: box.height });
}

/**
 * Compares semantic boundaries so reverting an edit restores original lexical bytes.
 * @param left - First boundary.
 * @param right - Second boundary.
 * @returns Whether all four coordinates match.
 */
export function sameSourceBoundary(left: OFDBox, right: OFDBox): boolean {
  return (
    left.x === right.x &&
    left.y === right.y &&
    left.width === right.width &&
    left.height === right.height
  );
}

/**
 * Formats changed coordinates while keeping the original tokens for unchanged values.
 * @param original - Decoded original attribute.
 * @param before - Original numeric boundary.
 * @param after - Current numeric boundary.
 * @returns Replacement attribute value without number quantization.
 */
export function formatSourceBoundary(original: string, before: OFDBox, after: OFDBox): string {
  const keys = ["x", "y", "width", "height"] as const;
  let index = 0;
  return original.replace(/\S+/gu, token => {
    const key = keys[index++]!;
    return before[key] === after[key] ? token : String(after[key]);
  });
}
