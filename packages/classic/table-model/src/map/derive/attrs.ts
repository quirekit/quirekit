import type { Mark, Node as PMNode } from "@quirekit/pm";
import { createWordTableMapDiagnostic } from "../diagnostics";
import type { WordTableMapDiagnostic } from "../types";

/**
 * Reads the declared grid width from table attrs.
 *
 * @param tableNode - Source table node.
 * @returns Declared grid width, or zero when absent.
 */
export function getDeclaredGridWidth(tableNode: PMNode): number {
  const grid: unknown = tableNode.attrs.grid;
  return Array.isArray(grid) ? grid.length : 0;
}

/**
 * Reads a non-negative row offset attr.
 *
 * @param attrs - Source attrs.
 * @param name - Attribute name.
 * @param rowIndex - Row index used for diagnostics.
 * @param diagnostics - Mutable diagnostics output.
 * @returns Non-negative offset count.
 */
export function readGridOffset(
  attrs: Readonly<Record<string, unknown>>,
  name: "gridBefore" | "gridAfter",
  rowIndex: number,
  diagnostics: WordTableMapDiagnostic[]
): number {
  const value = attrs[name];

  if (value === null || value === undefined) {
    return 0;
  }

  if (Number.isInteger(value) && (value as number) >= 0) {
    return value as number;
  }

  diagnostics.push(createWordTableMapDiagnostic({
    code: "invalid-grid-offset",
    message: `${name} must be a non-negative integer.`,
    rowIndex
  }));

  return 0;
}

/**
 * Reads a positive integer value.
 *
 * @param value - Unknown source value.
 * @param fallback - Value returned when source is invalid.
 * @returns Positive integer.
 */
export function readPositiveInteger(value: unknown, fallback: number): number {
  return Number.isInteger(value) && (value as number) > 0
    ? value as number
    : fallback;
}

/**
 * Reads a Word vertical merge marker.
 *
 * @param value - Unknown source value.
 * @returns Normalized vertical merge marker.
 */
export function readVerticalMerge(value: unknown): "restart" | "continue" | null {
  return value === "restart" || value === "continue" ? value : null;
}

/**
 * Reports whether a cell has meaningful textual content.
 *
 * @param cellNode - Source cell node.
 * @returns True when it has text other than blanks and text pending deletion.
 */
export function hasMeaningfulContent(cellNode: PMNode): boolean {
  let found = false;
  cellNode.descendants((node) => {
    // Text pending deletion has left the cell, such as what a pending merge moved out of a cell it covers.
    if (node.isText && node.text!.trim().length > 0 && !node.marks.some(isPendingDeletion)) found = true;
    return !found;
  });
  return found;
}

/** @param mark - A mark of text. @returns Whether it records the text's pending deletion. */
function isPendingDeletion(mark: Mark): boolean {
  return mark.type.name === "wordRevision" && (mark.attrs as { readonly kind?: unknown }).kind === "content-deletion";
}
