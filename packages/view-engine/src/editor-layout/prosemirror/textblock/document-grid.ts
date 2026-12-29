import type { QuireFontLineExtents } from "@quirekit/layout/inline";
import { resolveTextLineBox } from "@quirekit/renderer/text-line-box";
import type { QuireLineGrid, QuireParagraphFormatting } from "../../../document-profile/types";
import type { QuireNodeTextMetrics } from "../font";

/** Active line-grid participation resolved for one body paragraph. */
export interface QuireLineGridParticipation {
  /** Validated section grid supplying the physical line pitch. */
  readonly grid: QuireLineGrid;
  /** Line pitch in CSS pixels. */
  readonly linePitch: number;
  /** Stable fragment and block-input cache variant. */
  readonly cacheVariant: string;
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
 * The box of the paragraph's tallest line serves estimates and markers; each
 * shaped line sizes itself from its own content through the returned policy.
 *
 * @param font - Base font of the paragraph.
 * @param natural - Single-line extents across the paragraph's fonts.
 * @param participation - Admitted section grid.
 * @param lineSpacing - Paragraph line spacing, or null for single spacing.
 * @returns Grid-aligned line metrics shared by shaping and pagination.
 */
export function resolveQuireLineGridMetrics(font: string, natural: QuireFontLineExtents,
  participation: QuireLineGridParticipation, lineSpacing: QuireParagraphFormatting["lineSpacing"]): QuireNodeTextMetrics {
  const policy = { mode: lineSpacing?.mode ?? "multiple", value: lineSpacing?.value ?? 1, gridPitch: participation.linePitch };
  const box = resolveTextLineBox(natural, natural, policy);
  return { font, lineHeight: box.height, baselineOffset: box.ascent, lineHeightMode: "minimum",
    lineSpacing: { ...policy, fallbackMetrics: natural } };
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
