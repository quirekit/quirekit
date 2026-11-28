import type { OFDMatrix } from "../../model/types";
import { OFDSourceError } from "../error";

/** Effective matrix when a graphic omits CTM. */
export const sourceIdentity: OFDMatrix = Object.freeze([1, 0, 0, 1, 0, 0]);

/**
 * Reads a finite source number using the OFD decimal syntax.
 * @param value - Original numeric token.
 * @returns Finite number.
 */
export function sourceNumber(value: string): number {
  if (
    !/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/iu.test(value) ||
    !Number.isFinite(Number(value))
  ) {
    throw new OFDSourceError(`Invalid OFD number: ${value}`);
  }
  return Number(value);
}

/**
 * Reads a six-value local matrix or its default.
 * @param value - Original CTM attribute.
 * @returns Immutable effective matrix.
 */
export function parseSourceMatrix(value: string | undefined): OFDMatrix {
  return value === undefined
    ? sourceIdentity
    : copySourceMatrix(value.trim().split(/\s+/u).map(sourceNumber) as unknown as OFDMatrix);
}

/**
 * Validates and copies caller-owned affine data.
 * @param matrix - Six coefficients.
 * @returns Independent frozen tuple.
 */
export function copySourceMatrix(matrix: OFDMatrix): OFDMatrix {
  if (
    !Array.isArray(matrix) ||
    matrix.length !== 6 ||
    Array.from(matrix).some(value => typeof value !== "number" || !Number.isFinite(value))
  ) {
    throw new OFDSourceError("CTM must contain six finite numbers.");
  }
  return Object.freeze([...matrix]) as OFDMatrix;
}

/**
 * Compares effective affine matrices without changing lexical precision.
 * @param left - First matrix.
 * @param right - Second matrix.
 * @returns Whether every coefficient matches.
 */
export function sameSourceMatrix(left: OFDMatrix, right: OFDMatrix): boolean {
  return left.every((value, index) => value === right[index]);
}
