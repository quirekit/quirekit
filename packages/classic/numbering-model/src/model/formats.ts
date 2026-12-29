import { isNumberFormat, numberFormats } from "@quirekit/numbering";
import type { WordNumberingFormat } from "../types";

/** Canonical Word numbering formats with native QuireKit semantics. */
export const wordNumberingFormats: ReadonlySet<WordNumberingFormat> = new Set<WordNumberingFormat>([...numberFormats, "bullet"]);

/**
 * Reports whether one value names a natively represented numbering format.
 *
 * @param value - Candidate source or persisted format.
 * @returns Whether the canonical numbering model accepts the value.
 */
export function isWordNumberingFormat(
  value: unknown
): value is WordNumberingFormat {
  return value === "bullet" || isNumberFormat(value);
}
