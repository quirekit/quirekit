import type { IndentationFields } from "./types";

/**
 * Combines the indentation set in several places, each field on its own.
 *
 * @param layers - Indentation from the most to the least important; an explicit zero still wins over later layers.
 * @returns First set value of every field.
 */
export function mergeIndentation<T>(layers: readonly IndentationFields<T>[]): IndentationFields<T> {
  let start: T | null = null;
  let end: T | null = null;
  let firstLine: T | null = null;
  for (const layer of layers) {
    start ??= layer.start;
    end ??= layer.end;
    firstLine ??= layer.firstLine;
  }
  return { start, end, firstLine };
}
