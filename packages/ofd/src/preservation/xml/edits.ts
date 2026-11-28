import type { SourceEdit, SourceElement } from "./types";

/**
 * Applies non-overlapping edits in original coordinates.
 * @param text - Retained XML string.
 * @param edits - XML-safe replacement intervals.
 * @returns Updated text without normalizing untouched lexical content.
 */
export function applySourceEdits(text: string, edits: readonly SourceEdit[]): string {
  for (const edit of [...edits].sort((left, right) => right.start - left.start)) {
    text = text.slice(0, edit.start) + edit.value + text.slice(edit.end);
  }
  return text;
}

/**
 * Adds one attribute update, insertion, or removal without rebuilding its element.
 * @param element - Original owning element.
 * @param name - Unqualified standard attribute.
 * @param value - XML-safe value, or undefined to remove an existing attribute.
 * @param edits - Original-coordinate patch collection.
 */
export function editSourceAttribute(
  element: SourceElement,
  name: string,
  value: string | undefined,
  edits: SourceEdit[]
): void {
  const attribute = element.attributes.get(name);
  if (attribute) {
    if (value === undefined) {
      edits.push({ start: attribute.outerStart, end: attribute.outerEnd, value: "" });
    } else if (attribute.value !== value) {
      edits.push({ start: attribute.start, end: attribute.end, value });
    }
  } else if (value !== undefined) {
    edits.push({ start: element.insertAt, end: element.insertAt, value: ` ${name}="${value}"` });
  }
}
