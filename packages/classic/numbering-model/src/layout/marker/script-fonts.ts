import type { QuireDocumentFontTheme } from "@quirekit/core";
import { resolveQuireFontSubstitutionCandidates } from "@quirekit/core";
import { containsRtlCharacter, resolveBidiEmbeddingLevels } from "@quirekit/renderer";
import { resolveWordFontSelection } from "@quirekit/classic-styles-model";
import { classifyTextFontSlot, isTextFontContinuation } from "@quirekit/renderer/text-fonts";
import type { WordNumberingMarkerStyle, WordNumberingMarkerThemeFont } from "../../types";
import type { WordNumberingMarkerInheritanceTypography } from "../types";

type WordFontSlot = "latin" | "eastAsia" | "complexScript";

/** Consecutive marker characters drawn through one script font slot. */
export interface WordMarkerScriptRun {
  /** Characters of the run, in logical order. */
  readonly text: string;
  /** Script slot every character of the run selects. */
  readonly slot: WordFontSlot;
  /** Slot family with its substitutes, or undefined when the paragraph family stays authoritative. */
  readonly families: readonly string[] | undefined;
}

/**
 * Splits marker text into runs by the script font slot each character takes, as Word does for run text.
 *
 * Each character selects the Latin, East Asian, or complex-script slot from
 * the merged hint; combining characters stay with their base. A character the
 * bidirectional order resolves right to left, such as the period of “1.” in a
 * right-to-left paragraph, takes the complex-script slot as Word measures.
 * Level slots override the paragraph mark's inherited slots one by one.
 *
 * @param text - Marker display text.
 * @param style - Optional numbering-level marker style delta.
 * @param documentFontTheme - Optional major/minor document font authority.
 * @param inheritance - Paragraph-mark slots, hint, and East Asian language.
 * @returns Runs in logical order; empty for empty text.
 */
export function resolveMarkerScriptRuns(
  text: string,
  style: WordNumberingMarkerStyle | undefined,
  documentFontTheme: QuireDocumentFontTheme | undefined,
  inheritance: WordNumberingMarkerInheritanceTypography | undefined
): readonly WordMarkerScriptRun[] {
  const fonts = style?.fonts;
  const inherited = inheritance?.fontSet;
  const families: Record<WordFontSlot, string | undefined> = {
    latin: resolveThemeFont(fonts?.asciiTheme, documentFontTheme) ?? fonts?.ascii
      ?? resolveThemeFont(fonts?.highAnsiTheme, documentFontTheme) ?? fonts?.highAnsi ?? inherited?.latin,
    eastAsia: resolveThemeFont(fonts?.eastAsiaTheme, documentFontTheme) ?? fonts?.eastAsia ?? inherited?.eastAsia,
    complexScript: resolveThemeFont(fonts?.complexScriptTheme, documentFontTheme) ?? fonts?.complexScript
      ?? inherited?.complexScript
  };
  const language = inheritance?.languageEastAsia;
  const selectSlot = resolveWordFontSelection([{
    fontSelectionHint: fonts?.hint ?? inheritance?.fontSelectionHint, ...(language === undefined ? {} : { languageEastAsia: language })
  }]);
  const base = inheritance?.baseDirection ?? "ltr";
  const levels = base === "rtl" || containsRtlCharacter(text) ? resolveBidiEmbeddingLevels(text, base) : null;
  const runs: { slot: WordFontSlot; text: string }[] = [];
  let offset = 0;
  for (const character of text) {
    const last = runs.at(-1);
    const slot = last !== undefined && isTextFontContinuation(character) ? last.slot
      : (levels?.[offset] ?? 0) % 2 === 1 ? "complexScript" : selectSlot?.(character) ?? classifyTextFontSlot(character);
    offset += character.length;
    if (last?.slot === slot) last.text += character;
    else runs.push({ slot, text: character });
  }
  return runs.map((run) => ({ ...run, families: expandFamily(families[run.slot]) }));
}

/**
 * Lists a family followed by its registered substitutes.
 *
 * @param family - Requested family.
 * @returns Deduplicated fallback list, or undefined without a family.
 */
function expandFamily(family: string | undefined): readonly string[] | undefined {
  if (family === undefined) return undefined;
  return [...new Set([family, ...resolveQuireFontSubstitutionCandidates({ requestedFamily: family })
    .map((candidate) => candidate.family)])];
}

/**
 * Resolves one ST_Theme token through the canonical body or heading font set.
 *
 * @param themeFont - Exact OOXML theme-font token.
 * @param documentFontTheme - Optional major/minor document font authority.
 * @returns Logical family selected by the token, or undefined when unavailable.
 */
export function resolveThemeFont(
  themeFont: WordNumberingMarkerThemeFont | undefined,
  documentFontTheme: QuireDocumentFontTheme | undefined
): string | undefined {
  if (themeFont === undefined || documentFontTheme === undefined) return undefined;
  const fontSet = themeFont.startsWith("major")
    ? documentFontTheme.heading ?? documentFontTheme.body
    : documentFontTheme.body;
  if (themeFont.endsWith("EastAsia")) return fontSet.eastAsia;
  if (themeFont.endsWith("Bidi")) return fontSet.complexScript;
  return fontSet.latin;
}
