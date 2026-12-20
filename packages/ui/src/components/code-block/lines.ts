import type { QuireKitCodeBlockLineSlotProps } from "./types";

/**
 * @param code - Exact source, preserving empty interior lines and all newline conventions.
 * @param startLine - Requested first line number.
 * @returns Visible lines with one-based numbering and no phantom terminating row.
 */
export function codeLines(code: string, startLine?: number): QuireKitCodeBlockLineSlotProps[] {
  const start = Number.isFinite(startLine) ? Math.max(1, Math.trunc(startLine!)) : 1;
  const source = code.split(/\r\n|\r|\n/);
  // A terminating separator ends the last source line; it does not add a numbered blank line.
  if (source.length > 1 && source.at(-1) === "") source.pop();
  return source.map((text, index) => ({ text, number: start + index }));
}
