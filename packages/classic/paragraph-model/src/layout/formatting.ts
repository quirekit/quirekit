import { projectWordParagraphTabs } from "./tabs";
import { isWordFrameReset, projectWordParagraphFrame } from "./frame";
import { wordExactLineBaselineRatio } from "../model/spacing";
import type { WordParagraphBorder, WordParagraphFormatting, WordParagraphMarkFormatting } from "../types";
import type {
  WordParagraphModelBorder,
  WordParagraphModelFormatting,
  WordParagraphModelMarkTypography
} from "./types";
import { resolveWordFontLineExtents, resolveWordSolidFontLineExtents } from "./font-line-extents";
import { createWordParagraphLayoutSignature, measurementSignature } from "./signatures";

export { createWordParagraphLayoutSignature } from "./signatures";

const cssPixelsPerPoint = 96 / 72;

const supportedParagraphBorderStyles = new Set([
  "single", "thick", "double", "triple", "dotted", "dashSmallGap", "dashed", "dotDash", "dotDotDash",
  "thinThickSmallGap", "thickThinSmallGap", "thinThickThinSmallGap",
  "thinThickMediumGap", "thickThinMediumGap", "thinThickThinMediumGap", "thinThickLargeGap", "thickThinLargeGap", "thinThickThinLargeGap"
]);

/**
 * Projects effective Word paragraph formatting into layout-ready values.
 *
 * Word unit conversions (points, eighths of a point) and file-format defaults
 * such as enabled widow control happen here, so a layout engine receives CSS
 * pixels and neutral policies only.
 *
 * @param formatting - Effective paragraph formatting after style resolution.
 * @param useNaturalMetrics - Whether Word document or direct-format authority admits natural font metrics.
 * @param defaultTabInterval - Effective document interval for literal-tab paragraphs, in twips.
 * @param lineFit - Document line-edge policies for Word paragraphs.
 * @param styleKey - Effective paragraph style identity compared by contextual spacing (§17.3.1.9).
 * @param place - Effective numbering instance and whether the paragraph sits in a table cell, for automatic spacing, and
 * whether the document leaves the fonts' line gap out of its lines.
 * @returns Layout projection carrying the formatting as its token.
 */
export function projectWordParagraphLayoutFormatting(
  formatting: WordParagraphFormatting,
  useNaturalMetrics: boolean,
  defaultTabInterval?: number,
  lineFit?: WordParagraphModelFormatting["lineFit"],
  styleKey?: string,
  place?: { readonly numId?: string | undefined; readonly insideTableCell?: boolean | undefined; readonly solidLines?: boolean | undefined }
): WordParagraphModelFormatting {
  const contextual = formatting.spacing.contextual === true;
  const key = styleKey ?? formatting.styleId ?? "";
  const { beforeAutoSpacing, afterAutoSpacing } = formatting.spacing;
  const automatic = beforeAutoSpacing === true || afterAutoSpacing === true
    ? { before: beforeAutoSpacing === true, after: afterAutoSpacing === true, afterAtEnd: place?.insideTableCell === true } : undefined;
  // Baseline and auto keep the shared baseline every run already sits on.
  const textAlignment = formatting.textAlignment === "top" || formatting.textAlignment === "center"
    || formatting.textAlignment === "bottom" ? formatting.textAlignment : undefined;
  const line = formatting.spacing.line;
  const tabs = projectWordParagraphTabs(formatting, defaultTabInterval);
  const frame = formatting.frame == null || isWordFrameReset(formatting.frame) ? undefined : projectWordParagraphFrame(formatting.frame);
  // A frame sized to its content takes the frame's alignment, which places its one line in the flow.
  const frameAlignment = frame !== undefined && frame.horizontal.width === undefined && frame.horizontal.offset === undefined
    ? frame.horizontal.align === "before" ? "start" : frame.horizontal.align : undefined;
  return {
    token: formatting,
    signature: createWordParagraphLayoutSignature(formatting) + (tabs?.defaultInterval === undefined ? '' : `|default-tab:${tabs.defaultInterval}`)
      + (lineFit ? `|line-fit:${lineFit.hangTrailingSpaces}:${lineFit.compressPunctuation}:${lineFit.compressAdjacentPunctuation !== false}:${lineFit.balanceSpaces === true}` : '')
      + (lineFit?.underlineTrailingSpaces === undefined ? '' : `|underline-trailing:${lineFit.underlineTrailingSpaces}`)
      + (contextual ? '|contextual' : '') + (place?.solidLines === true ? '|solid' : '') + (automatic === undefined ? '' : `|auto-end:${automatic.afterAtEnd}`) + (frame === undefined ? '' : `|frame:${frame.key}`)
      + (textAlignment === undefined ? '' : `|text-alignment:${textAlignment}`),
    // overflowPunct is on unless a style or the paragraph sets it off (ECMA-376 §17.3.1.21).
    // Word compresses adjacent full-width marks whatever characterSpacingControl says, and gives up
    // side bearings at a line end only in paragraphs whose lines fill the measure.
    ...(lineFit ? { lineFit: { ...lineFit, hangPunctuation: formatting.eastAsianLayout.overflowPunctuation !== false,
      compressPunctuation: lineFit.compressPunctuation === true && (formatting.alignment === "justify" || formatting.alignment === "distribute"),
      compressAdjacentPunctuation: lineFit.compressAdjacentPunctuation !== false,
      ...(textAlignment === undefined ? {} : { textAlignment }) } }
      : textAlignment === undefined ? {} : { lineFit: { textAlignment } }),
    indentation: frame === undefined ? formatting.indentation : { base: formatting.indentation, frame },
    tabs,
    autoSpacing: {
      ideographAlpha: formatting.eastAsianLayout.autoSpaceLatin === false ? 0 : 0.25,
      ideographNumeric: formatting.eastAsianLayout.autoSpaceNumber === false ? 0 : 0.25
    },
    avoidPunctuationBreaks: formatting.eastAsianLayout.kinsoku !== false,
    alignment: frameAlignment ?? formatting.alignment,
    direction: formatting.direction,
    snapToGrid: formatting.documentGrid.snapToGrid,
    lineSpacing: line === null ? null : {
      mode: line.rule === "exact" ? "exact" : line.rule === "atLeast" ? "at-least" : "multiple",
      value: line.value / (line.rule === "auto" ? 240 : 15),
      ...(line.rule === "exact" ? { exactBaselineRatio: wordExactLineBaselineRatio } : {})
    },
    naturalLineMetrics: useNaturalMetrics || line !== null,
    fontLineExtents: place?.solidLines === true ? resolveWordSolidFontLineExtents : resolveWordFontLineExtents,
    pagination: projectPagination(formatting.pagination),
    spacingContext: { key, contextual, ...(place?.numId === undefined ? {} : { listKey: `${key}|${place.numId}` }),
      ...(automatic === undefined ? {} : { automatic }) },
    ...(frame === undefined ? {} : { frame }),
    markTypography: projectMarkTypography(formatting.markFormatting ?? null),
    decoration: projectDecoration(formatting)
  };
}

/**
 * Compiles Word pagination flags into a block pagination policy.
 *
 * OOXML enables widow and orphan control unless a direct or inherited value
 * turns it off, so the effective default is applied here.
 *
 * @param pagination - Effective pagination flags.
 * @returns Neutral block pagination policy.
 */
function projectPagination(pagination: WordParagraphFormatting["pagination"]): WordParagraphModelFormatting["pagination"] {
  // Word fits a body line at the page end by its text; the extra spacing of multiple line spacing may pass the margin.
  if (pagination === null) return { widows: 2, orphans: 2, lineFitsByText: true };
  const widows = pagination.widowControl === false ? 1 : 2;
  return {
    ...(pagination.pageBreakBefore === true ? { breakBefore: "page" as const } : {}),
    ...(pagination.keepLines === true ? { keepTogether: true } : {}),
    ...(pagination.keepNext === true ? { keepWithNext: true } : {}),
    widows,
    orphans: widows,
    lineFitsByText: true
  };
}

/**
 * Converts paragraph-mark formatting into CSS typography.
 *
 * @param formatting - Paragraph-mark formatting, when present.
 * @returns Typography with the font size in CSS pixels, or null.
 */
function projectMarkTypography(formatting: WordParagraphMarkFormatting | null): WordParagraphModelMarkTypography | null {
  if (formatting === null) return null;
  return {
    bold: formatting.bold,
    italic: formatting.italic,
    fontSize: formatting.fontSizePt === null ? null : formatting.fontSizePt * 96 / 72,
    fontFamily: formatting.fontFamily,
    fontFamilyEastAsia: formatting.fontFamilyEastAsia ?? null,
    fontFamilyComplexScript: formatting.fontFamilyComplexScript ?? null,
    fontSelectionHint: formatting.fontHint ?? null,
    underline: formatting.underline,
    strike: formatting.strike,
    color: formatting.color === null || formatting.color === "auto" ? null : formatting.color
  };
}

/**
 * Converts shading and borders into logical decoration in CSS pixels.
 *
 * @param formatting - Effective paragraph formatting.
 * @returns Decoration, or null when the paragraph has no visible shading or border.
 */
function projectDecoration(formatting: WordParagraphFormatting): WordParagraphModelFormatting["decoration"] {
  const borders = formatting.borders ?? null;
  const shading = formatting.shading ?? null;
  const fill = shading?.fill === null || shading?.fill === "auto" ? undefined : shading?.fill;
  const top = compileBorder(borders?.top ?? null);
  const bottom = compileBorder(borders?.bottom ?? null);
  const start = compileBorder(borders?.start ?? null);
  const end = compileBorder(borders?.end ?? null);
  if (fill === undefined && top === undefined && bottom === undefined && start === undefined && end === undefined) {
    return null;
  }
  const between = compileBorder(borders?.between ?? null);
  return {
    // Word groups neighbours by their four borders and effective side indents; the between border is not compared.
    groupKey: JSON.stringify([top ?? null, bottom ?? null, start ?? null, end ?? null,
      effectiveStartIndent(formatting.indentation), measurementSignature(formatting.indentation.end)]),
    ...(between === undefined ? {} : { between }),
    // Word decorations extend beyond the text indentation interval; this is
    // independent of border space and must not reduce the wrapping width.
    inlineOutset: 96 / 25.4 / 2,
    ...(fill === undefined ? {} : { fill }),
    ...(top === undefined ? {} : { top }),
    ...(bottom === undefined ? {} : { bottom }),
    ...(start === undefined ? {} : { start }),
    ...(end === undefined ? {} : { end })
  };
}

/**
 * Resolves the start indent Word compares when grouping bordered paragraphs: the smaller of the start indent and
 * the first line's start.
 *
 * @param indentation - Effective paragraph indentation.
 * @returns Comparable start indent.
 */
function effectiveStartIndent(indentation: WordParagraphFormatting["indentation"]): readonly [string, number] | null {
  const { start, firstLine } = indentation;
  if (firstLine === null || (start !== null && start.unit !== firstLine.unit)) return measurementSignature(start);
  return [firstLine.unit, (start?.value ?? 0) + Math.min(0, firstLine.value)];
}

/**
 * Converts one canonical Word border side into CSS pixels.
 *
 * @param value - Canonical border side.
 * @returns Border side, or undefined for absent, none, or unsupported styles.
 */
function compileBorder(value: WordParagraphBorder | null): WordParagraphModelBorder | undefined {
  if (value === null || value.style === "none" || value.style === "nil" || !supportedParagraphBorderStyles.has(value.style)) {
    return undefined;
  }
  return {
    style: value.style,
    ...(value.color === null || value.color === "auto" ? {} : { strokeStyle: value.color }),
    lineWidth: Math.max(1 / 8 * cssPixelsPerPoint, (value.sizeEighthPoints ?? 4) / 8 * cssPixelsPerPoint),
    space: (value.spacePoints ?? 0) * cssPixelsPerPoint
  };
}
