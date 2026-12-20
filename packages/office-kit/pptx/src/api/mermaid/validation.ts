import type { Box } from "./types.ts";

/** The Mermaid source or requested layout cannot be converted to editable slide objects. */
export class MermaidSyntaxError extends Error {
  override readonly name = "MermaidSyntaxError";
}

/** @param message - Actionable correction for the author. @returns Never returns. */
export function invalid(message: string): never {
  throw new MermaidSyntaxError(message);
}

/** @param source - Untrusted Mermaid source. @param box - Diagram placement in pixels. */
export function validateSource(source: string, box: Box): void {
  if (typeof source !== "string" || !source.length || source.length > 32768 || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\ud800-\udfff\ufffe\uffff]/u.test(source))
    invalid("Use 1–32768 characters of plain Mermaid source.");
  if (![box.x, box.y, box.width, box.height].every(n => Number.isFinite(n) && Math.abs(n) <= 100000) ||
      box.width < 0.01 || box.height < 0.01) invalid("Provide valid Mermaid diagram bounds.");
}
