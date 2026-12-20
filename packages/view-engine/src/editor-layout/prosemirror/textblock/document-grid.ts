import type { QuireTextMeasurer } from "@quirekit/layout/text";
import { resolveQuireLineGridBox, type QuireFontLineExtentsResolver, type QuireInlineTextRun } from "@quirekit/layout/inline";
import type { QuireLineGrid, QuireParagraphFormatting } from "../../../document-profile/types";
import type { QuireNodeTextMetrics } from "../font";
import {
  resolveQuireNaturalRunGlyphMetrics,
  type QuireNaturalRunGlyphMetrics
} from "./natural-line-metrics";

/** Active line-grid participation resolved for one body paragraph. */
export interface QuireLineGridParticipation {
  /** Validated section grid supplying the physical line pitch. */
  readonly grid: QuireLineGrid;
  /** Line pitch in CSS pixels. */
  readonly linePitch: number;
  /** Stable fragment and block-input cache variant. */
  readonly cacheVariant: string;
}

/** Inputs used to project one admitted paragraph onto a section line grid. */
export interface ResolveQuireLineGridMetricsOptions {
  /** Natural paragraph strut before document-grid projection. */
  readonly naturalMetrics: QuireNodeTextMetrics;
  /** Mark-resolved inline runs, empty when the paragraph mark owns the line. */
  readonly runs: readonly QuireInlineTextRun[];
  /** Text measurer used to obtain font ascent and descent. */
  readonly textMeasurer: QuireTextMeasurer;
  /** Optional already measured run metrics shared with paragraph spacing. */
  readonly naturalGlyphMetrics?: QuireNaturalRunGlyphMetrics | undefined;
  /** Optional document rule replacing measured face boxes. */
  readonly fontLineExtents?: QuireFontLineExtentsResolver | undefined;
  /** Admitted section-grid participation for this paragraph. */
  readonly participation: QuireLineGridParticipation;
  /** Paragraph line spacing applied on top of the grid, or null for single spacing. */
  readonly lineSpacing?: QuireParagraphFormatting["lineSpacing"] | undefined;
}

/**
 * Resolves whether one paragraph participates in its active section line grid.
 *
 * Inherited `snapToGrid` values participate. Explicit opt-out, exact line
 * spacing, and inactive section grids bypass the grid; the paragraph model
 * decides whether table-cell content opts out.
 *
 * @param paragraph - Effective paragraph formatting for the candidate textblock.
 * @param sectionGrid - Active section line-grid authority.
 * @returns Active participation and cache identity, or `null` when bypassed.
 */
export function resolveQuireLineGridParticipation(
  paragraph: QuireParagraphFormatting,
  sectionGrid: QuireLineGrid | null | undefined
): QuireLineGridParticipation | null {
  if (sectionGrid === null || sectionGrid === undefined) return null;
  if (paragraph.snapToGrid === false || paragraph.lineSpacing?.mode === "exact") return null;

  return {
    grid: sectionGrid,
    linePitch: sectionGrid.linePitch,
    cacheVariant: `line-grid:${sectionGrid.signature}`
  };
}

/**
 * Resolves line metrics on the section line grid with the paragraph's line spacing.
 *
 * The application strut is not used as glyph extent. When a measurer cannot
 * provide ascent/descent, the CSS font size supplies a bounded fallback.
 *
 * @param options - Natural metrics, runs, measurer, admitted grid, and line spacing.
 * @returns Grid-aligned line metrics shared by shaping and pagination.
 */
export function resolveQuireLineGridMetrics(
  options: ResolveQuireLineGridMetricsOptions
): QuireNodeTextMetrics {
  const glyphMetrics = options.naturalGlyphMetrics
    ?? resolveQuireNaturalRunGlyphMetrics(
      options.runs,
      options.naturalMetrics.font,
      options.textMeasurer,
      undefined,
      options.fontLineExtents
    );
  const spacing = options.lineSpacing;
  const box = resolveQuireLineGridBox({
    pitch: options.participation.linePitch,
    contentExtent: glyphMetrics.lineHeight,
    contentBaseline: glyphMetrics.baselineOffset,
    spacing: spacing?.mode === "multiple" || spacing?.mode === "at-least" ? { mode: spacing.mode, value: spacing.value } : null
  });
  return { font: options.naturalMetrics.font, ...box, lineHeightMode: "minimum" };
}

/**
 * Returns a cache variant before collecting or measuring inline runs.
 *
 * @param paragraph - Effective paragraph formatting for the candidate textblock.
 * @param sectionGrid - Active section line-grid authority.
 * @param includeParagraphFormatting - Whether style-derived values need cache identity.
 * @returns Exact grid variant or the default shaping identity.
 */
export function resolveQuireTextblockMeasurementCacheVariant(
  paragraph: QuireParagraphFormatting,
  sectionGrid: QuireLineGrid | null | undefined,
  includeParagraphFormatting = true
): string {
  const gridVariant = resolveQuireLineGridParticipation(paragraph, sectionGrid)?.cacheVariant ?? sectionGrid?.signature ?? "default";
  if (!includeParagraphFormatting) return gridVariant;
  return `${gridVariant}|paragraph:${paragraph.signature}`;
}
