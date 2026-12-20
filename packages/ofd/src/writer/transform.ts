import type { OFDMatrix } from "../model/types";

/**
 * Tests for the identity transformation.
 *
 * @param matrix - Affine matrix.
 * @returns Whether it leaves every point in place.
 */
export function isIdentity(matrix: OFDMatrix): boolean {
  return matrix.every((value, index) => value === [1, 0, 0, 1, 0, 0][index]);
}

/**
 * Inverts an affine matrix.
 *
 * @param matrix - Invertible affine matrix `[a b c d e f]`.
 * @returns The inverse transformation.
 */
export function invert([a, b, c, d, e, f]: OFDMatrix): OFDMatrix {
  const determinant = a * d - b * c;
  if (!Number.isFinite(determinant) || Math.abs(determinant) < 1e-12) {
    throw new TypeError("A clipped OFD object requires an invertible CTM.");
  }
  return [
    d / determinant,
    -b / determinant,
    -c / determinant,
    a / determinant,
    (c * f - d * e) / determinant,
    (b * e - a * f) / determinant
  ];
}
