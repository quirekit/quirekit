import type { WordParagraphFormatting, WordParagraphMeasurement } from "../types";

/**
 * Creates stable cache identity from the effective layout-affecting fields.
 *
 * @param formatting - Effective canonical paragraph formatting.
 * @returns Deterministic JSON-safe signature for retained measurement caches.
 */
export function createWordParagraphLayoutSignature(formatting: WordParagraphFormatting): string {
  return JSON.stringify([
    formatting.alignment,
    formatting.direction,
    measurementSignature(formatting.indentation.start),
    measurementSignature(formatting.indentation.end),
    measurementSignature(formatting.indentation.firstLine),
    formatting.tabs,
    measurementSignature(formatting.spacing.before),
    formatting.spacing.beforeLines,
    formatting.spacing.beforeAutoSpacing,
    measurementSignature(formatting.spacing.after),
    formatting.spacing.afterLines,
    formatting.spacing.afterAutoSpacing,
    formatting.spacing.line?.rule ?? null,
    formatting.spacing.line?.value ?? null,
    formatting.pagination.widowControl,
    formatting.pagination.keepNext,
    formatting.pagination.keepLines,
    formatting.pagination.pageBreakBefore,
    formatting.documentGrid.adjustRightIndent,
    formatting.documentGrid.snapToGrid,
    formatting.eastAsianLayout.autoSpaceLatin,
    formatting.eastAsianLayout.autoSpaceNumber,
    formatting.eastAsianLayout.wordWrap,
    formatting.eastAsianLayout.kinsoku,
    formatting.eastAsianLayout.overflowPunctuation,
    formatting.eastAsianLayout.compressLineStartPunctuation,
    formatting.borders ?? null,
    formatting.shading ?? null,
    formatting.markFormatting ?? null
  ]);
}

/**
 * Projects one optional paragraph measurement into primitive cache identity.
 *
 * @param measurement - Canonical absolute or character-relative measurement.
 * @returns Stable unit/value pair, or null for inheritance.
 */
export function measurementSignature(
  measurement: WordParagraphMeasurement | null
): readonly [WordParagraphMeasurement["unit"], number] | null {
  return measurement === null ? null : [measurement.unit, measurement.value];
}
