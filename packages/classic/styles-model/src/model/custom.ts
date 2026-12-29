import type { WordNamedParagraphStylePreservation } from "./types";

/**
 * @param style - A named style.
 * @returns Whether it is a style of the document's own (`w:customStyle`), not one of the built-in styles.
 */
export function isWordCustomStyle(style: { readonly preservation?: WordNamedParagraphStylePreservation | null | undefined }): boolean {
  return style.preservation?.ooxml?.customStyle === true;
}
