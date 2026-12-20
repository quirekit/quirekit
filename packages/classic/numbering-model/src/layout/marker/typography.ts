import type { ResolvedWordNumberingMarker, WordNumberingMarkerStyle } from "../../types";
import type { QuireDocumentFontTheme } from "@quirekit/core";
import type { WordNumberingMarkerInheritanceTypography, WordNumberingMarkerTypography } from "../types";
import { projectSymbolFontBulletText } from "../symbol-font-bullets";
import { resolveMarkerScriptRuns, resolveThemeFont, type WordMarkerScriptRun } from "./script-fonts";

/** Optical size multiplier for the built-in literal bullet fallback. */
const builtInBulletFontScale = 1.2;
const cssPixelsPerPoint = 96 / 72;

/**
 * Resolves display text and typography for a generated Word list marker.
 *
 * @param marker - Resolved Word numbering marker semantics.
 * @param bodyFont - CSS font shorthand inherited from the paragraph.
 * @param documentFontTheme - Optional major/minor document font authority.
 * @param inheritance - Optional paragraph-mark paint typography.
 * @returns Effective marker typography used by both measurement and paint.
 */
export function resolveWordNumberingMarkerTypography(
  marker: ResolvedWordNumberingMarker,
  bodyFont: string,
  documentFontTheme?: QuireDocumentFontTheme | undefined,
  inheritance?: WordNumberingMarkerInheritanceTypography | undefined
): WordNumberingMarkerTypography {
  const style = marker.markerStyle;
  const explicitFamily = resolveMarkerFontFamily(style, documentFontTheme);
  const portableText = marker.kind === "bullet"
    ? projectSymbolFontBulletText(marker.text, explicitFamily)
    : null;
  const runs = portableText === null ? mergeSameFamilyRuns(resolveMarkerScriptRuns(marker.text, style, documentFontTheme, inheritance)) : [];
  const scale = marker.kind === "bullet" && explicitFamily === undefined && style?.fontSizePt === undefined
    && marker.pictureBullet === undefined ? builtInBulletFontScale : 1;
  const resolveFont = (families: readonly string[] | undefined) =>
    scaleMarkerFont(applyMarkerFontDelta(bodyFont, style, families), scale);
  const font = resolveFont(unionRunFamilies(runs));
  // Mixed slots paint run by run so every character keeps its own slot family.
  const fontRuns = runs.length > 1 ? runs.map((run) => ({ text: run.text, font: resolveFont(run.families) })) : undefined;
  const textDecoration = resolveMarkerDecoration(style, inheritance?.textDecoration);
  const textColor = style?.color === undefined || style.color === "auto"
    ? inheritance?.textColor
    : style.color;
  return {
    text: portableText ?? marker.text,
    font,
    ...(fontRuns === undefined ? {} : { fontRuns }),
    ...(textColor === undefined ? {} : { textColor }),
    ...(textDecoration === undefined ? {} : { textDecoration })
  };
}

/**
 * Selects the explicit family using the measured Word font slot priority.
 *
 * @param style - Optional marker style delta.
 * @param documentFontTheme - Optional major/minor document font authority.
 * @returns Selected family or undefined when the paragraph family remains authoritative.
 */
function resolveMarkerFontFamily(
  style: WordNumberingMarkerStyle | undefined,
  documentFontTheme: QuireDocumentFontTheme | undefined
): string | undefined {
  const fonts = style?.fonts;
  if (fonts === undefined) return undefined;
  return resolveThemeFont(fonts.asciiTheme, documentFontTheme) ?? fonts.ascii
    ?? resolveThemeFont(fonts.highAnsiTheme, documentFontTheme) ?? fonts.highAnsi
    ?? resolveThemeFont(fonts.eastAsiaTheme, documentFontTheme) ?? fonts.eastAsia
    ?? resolveThemeFont(fonts.complexScriptTheme, documentFontTheme)
    ?? fonts.complexScript;
}

/**
 * Joins adjacent runs that draw through the same family list.
 *
 * @param runs - Script runs in logical order.
 * @returns Runs whose neighbours always differ in family.
 */
function mergeSameFamilyRuns(runs: readonly WordMarkerScriptRun[]): readonly WordMarkerScriptRun[] {
  const merged: WordMarkerScriptRun[] = [];
  for (const run of runs) {
    const last = merged.at(-1);
    if (last !== undefined && last.families?.join() === run.families?.join()) {
      merged[merged.length - 1] = { ...last, text: last.text + run.text };
    } else merged.push(run);
  }
  return merged;
}

/**
 * Lists the families of every run, Latin first, for the marker's measurement font.
 *
 * @param runs - Script runs of the marker.
 * @returns Families in fallback order, or undefined when no run names a family.
 */
function unionRunFamilies(runs: readonly WordMarkerScriptRun[]): readonly string[] | undefined {
  const order = ["latin", "eastAsia", "complexScript"];
  const families = [...runs].sort((a, b) => order.indexOf(a.slot) - order.indexOf(b.slot)).flatMap((run) => run.families ?? []);
  return families.length === 0 ? undefined : [...new Set(families)];
}

/**
 * Applies explicit family, weight, and style deltas to a CSS font shorthand.
 *
 * @param bodyFont - Inherited CSS font shorthand.
 * @param style - Optional marker style delta.
 * @param families - Families to install in fallback order, or undefined to retain the body family.
 * @returns Effective marker font shorthand.
 */
function applyMarkerFontDelta(
  bodyFont: string,
  style: WordNumberingMarkerStyle | undefined,
  families: readonly string[] | undefined
): string {
  const sizeMatch = /\d+(?:\.\d+)?px(?:\/[^\s]+)?/u.exec(bodyFont);
  if (sizeMatch === null || sizeMatch.index === undefined) return bodyFont;
  let prefixes = bodyFont.slice(0, sizeMatch.index).trim().split(/\s+/u).filter(Boolean);
  if (style?.bold !== undefined) {
    prefixes = prefixes.filter((token) => !/^(?:normal|bold|bolder|lighter|[1-9]00)$/u.test(token));
  }
  if (style?.italic !== undefined) {
    prefixes = prefixes.filter((token) => !/^(?:normal|italic|oblique)$/u.test(token));
  }
  if (style?.italic === true) prefixes.unshift("italic");
  if (style?.bold === true) prefixes.push("bold");
  const size = style?.fontSizePt === undefined
    ? sizeMatch[0]
    : `${roundCssPixelSize(style.fontSizePt * cssPixelsPerPoint)}px`;
  const inheritedFamily = bodyFont.slice(sizeMatch.index + sizeMatch[0].length).trim();
  const resolvedFamily = families === undefined ? inheritedFamily : families.map(formatFontFamily).join(", ");
  return `${prefixes.length === 0 ? "" : `${prefixes.join(" ")} `}${size} ${resolvedFamily}`;
}

/**
 * Rounds one CSS pixel size enough to keep deterministic font tokens.
 *
 * @param value - Raw CSS pixel size converted from points.
 * @returns Pixel size rounded to six fractional digits.
 */
function roundCssPixelSize(value: number): number {
  return Math.round(value * 1_000_000) / 1_000_000;
}

/**
 * Formats one raw family for a CSS font shorthand.
 *
 * @param family - Raw family name.
 * @returns CSS-compatible family token.
 */
function formatFontFamily(family: string): string {
  const trimmed = family.trim();
  return /^-?[\p{L}_][\p{L}\p{N}_-]*$/u.test(trimmed) || /^['"].*['"]$/u.test(trimmed)
    ? trimmed
    : `"${trimmed.replaceAll("\\", "\\\\").replaceAll("\"", "\\\"")}"`;
}

/**
 * Scales a marker font's pixel size without changing style or family.
 *
 * @param font - CSS font shorthand.
 * @param scale - Optical size multiplier.
 * @returns Scaled CSS font shorthand.
 */
function scaleMarkerFont(font: string, scale: number): string {
  if (scale === 1) return font;
  return font.replace(
    /(\d+(?:\.\d+)?)px/u,
    (_, size: string) => `${Number(size) * scale}px`
  );
}

/**
 * Resolves simple marker decoration lines.
 *
 * @param style - Optional marker style delta.
 * @param inherited - Paragraph-mark decoration lines inherited by the marker.
 * @returns Decoration sequence or undefined when no line is enabled.
 */
function resolveMarkerDecoration(
  style: WordNumberingMarkerStyle | undefined,
  inherited: readonly ("underline" | "line-through")[] | undefined
): readonly ("underline" | "line-through")[] | undefined {
  const lines = new Set<"underline" | "line-through">(inherited ?? []);
  if (style?.underline === true) lines.add("underline");
  if (style?.underline === false) lines.delete("underline");
  if (style?.strike === true) lines.add("line-through");
  if (style?.strike === false) lines.delete("line-through");
  return lines.size === 0 ? undefined : [...lines];
}
