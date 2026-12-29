import { quireDefaultDocumentThemeAccents } from "@quirekit/core";
import { decodeLitAstPreservation } from "@quirekit/lit-docx-contract";

/** Accent colors of the document's theme (ECMA-376 Part 1, 20.1.6.2 clrScheme). */
const accentPattern = /<a:accent([1-6])>\s*<a:(?:srgbClr\b[^>]*?\bval|sysClr\b[^>]*?\blastClr)="([\da-f]{6})"/giu;

/**
 * Reads the accent colors of the document's theme.
 *
 * @param attrs - Document attributes.
 * @returns `#RRGGBB` colors in theme order; those of a new document when it has no theme.
 */
export function readDocumentThemeAccents(attrs: Readonly<Record<string, unknown>>): readonly string[] {
  const preservation = decodeLitAstPreservation(attrs.litAstDocumentPreservation) as { meta?: { rawXmlFiles?: Record<string, unknown> } } | null;
  const theme = preservation?.meta?.rawXmlFiles?.themeXml;
  const found = typeof theme === "string" ? [...theme.matchAll(accentPattern)].sort((a, b) => Number(a[1]) - Number(b[1])).map(match => match[2]!) : [];
  return (found.length > 0 ? found : quireDefaultDocumentThemeAccents).map(color => `#${color.toUpperCase()}`);
}
