import { describe, expect, it } from "vitest";
import { defaultWordParagraphFormatting, resolveWordParagraphFormatting } from "../model";
import { projectWordParagraphLayoutFormatting } from "./formatting";

describe("Word paragraph layout projection", () => {
  it.each([[null, null, 0.25, 0.25], [false, true, 0, 0.25], [true, false, 0.25, 0], [false, false, 0, 0]] as const)
    ("resolves script spacing defaults independently: %s/%s", (autoSpaceLatin, autoSpaceNumber, ideographAlpha, ideographNumeric) => {
      const formatting = resolveWordParagraphFormatting({ eastAsianLayout: { autoSpaceLatin, autoSpaceNumber } });
      expect(projectWordParagraphLayoutFormatting(formatting, true).autoSpacing).toEqual({ ideographAlpha, ideographNumeric });
    });
  it("marks automatic sides and the list a paragraph belongs to for neighbour-dependent spacing", () => {
    const formatting = resolveWordParagraphFormatting({ styleId: "Web", spacing: { beforeAutoSpacing: true, afterAutoSpacing: true } });
    expect(projectWordParagraphLayoutFormatting(formatting, true, undefined, undefined, "Web", { numId: "3", insideTableCell: true }).spacingContext)
      .toEqual({ key: "Web", contextual: false, listKey: "Web|3", automatic: { before: true, after: true, afterAtEnd: true } });
    expect(projectWordParagraphLayoutFormatting(defaultWordParagraphFormatting, true).spacingContext).toEqual({ key: "", contextual: false });
  });
  it("compresses adjacent full-width punctuation unless the document turns it off", () => {
    const fit = { hangTrailingSpaces: true, compressPunctuation: false };
    expect(projectWordParagraphLayoutFormatting(defaultWordParagraphFormatting, true, undefined, fit).lineFit)
      .toMatchObject({ compressAdjacentPunctuation: true });
  });
  it("gives up side bearings at a line end only where lines fill the measure", () => {
    const fit = { hangTrailingSpaces: true, compressPunctuation: true };
    /** @param alignment - Paragraph alignment. @returns Whether line ends may squeeze marks. */
    const compress = (alignment: "start" | "justify" | "distribute") => projectWordParagraphLayoutFormatting(
      resolveWordParagraphFormatting({ alignment }), true, undefined, fit).lineFit?.compressPunctuation;
    expect(["start", "justify", "distribute"].map(value => compress(value as "start"))).toEqual([false, true, true]);
  });
  it("passes the document's punctuation-kerning and balanced-space settings on", () => {
    const off = { hangTrailingSpaces: true, compressPunctuation: false, compressAdjacentPunctuation: false, balanceSpaces: true };
    const on = projectWordParagraphLayoutFormatting(defaultWordParagraphFormatting, true, undefined, { ...off, compressAdjacentPunctuation: true, balanceSpaces: undefined });
    const result = projectWordParagraphLayoutFormatting(defaultWordParagraphFormatting, true, undefined, off);
    const fitted = projectWordParagraphLayoutFormatting(defaultWordParagraphFormatting, true, undefined, { ...off, underlineTrailingSpaces: true });
    expect(fitted.signature).not.toBe(result.signature);
    expect(result.lineFit).toMatchObject({ compressAdjacentPunctuation: false, balanceSpaces: true });
    expect(result.signature).not.toBe(on.signature);
  });
  it("enables basic punctuation by default and preserves an explicit false", () => {
    const inherited = projectWordParagraphLayoutFormatting(defaultWordParagraphFormatting, false);
    const disabled = projectWordParagraphLayoutFormatting(resolveWordParagraphFormatting({ eastAsianLayout: { kinsoku: false } }), true);
    const enabled = projectWordParagraphLayoutFormatting(resolveWordParagraphFormatting({ eastAsianLayout: { kinsoku: true } }), true);
    expect(inherited.avoidPunctuationBreaks).toBe(true);
    expect(enabled.avoidPunctuationBreaks).toBe(true);
    expect(disabled.avoidPunctuationBreaks).toBe(false);
    expect(disabled.signature).not.toBe(enabled.signature);
  });

  it("projects absolute right dot tabs without exposing Word units", () => {
    const formatting = resolveWordParagraphFormatting({ tabs: [
      { position: { unit: "dxa", value: 8296 }, alignment: "end", leader: "dot" }
    ] });
    expect(projectWordParagraphLayoutFormatting(formatting, true).tabs).toEqual({
      stops: [{ position: 8296 / 15, alignment: "end", leader: "." }]
    });
    expect(projectWordParagraphLayoutFormatting(resolveWordParagraphFormatting({ tabs: [
      { position: { unit: "dxa", value: 4513 }, alignment: "decimal" },
      { position: { unit: "dxa", value: 9020 }, alignment: "end", leader: "middleDot" }
    ] }), true).tabs).toEqual({ stops: [
      { position: 4513 / 15, alignment: "decimal" },
      { position: 9020 / 15, alignment: "end", leader: "\u00b7" }
    ] });
    expect(projectWordParagraphLayoutFormatting(resolveWordParagraphFormatting({ tabs: [
      { position: { unit: "dxa", value: 8296 }, alignment: "bar" }
    ] }), true).tabs).toBeUndefined();
  });

  it('consumes clear instructions before native geometry without disabling the default grid', () => {
    const formatting = resolveWordParagraphFormatting({ tabs: [
      { position: { unit: 'dxa', value: 1440 }, alignment: 'clear' },
      { position: { unit: 'dxa', value: 2160 }, alignment: 'start' },
    ] });
    expect(projectWordParagraphLayoutFormatting(formatting, true, 720).tabs).toEqual({
      stops: [{ position: 144, alignment: 'start' }], defaultInterval: 48,
    });
    expect(formatting.tabs).toHaveLength(2);
    const cleared = resolveWordParagraphFormatting({ tabs: [
      { position: { unit: 'dxa', value: 1440 }, alignment: 'clear' },
    ] });
    expect(projectWordParagraphLayoutFormatting(cleared, true, 720).tabs).toEqual({ stops: [], defaultInterval: 48 });
    const ordered = resolveWordParagraphFormatting({ tabs: [
      { position: { unit: 'dxa', value: 720 }, alignment: 'start' },
      { position: { unit: 'dxa', value: 720 }, alignment: 'clear' },
    ] });
    expect(projectWordParagraphLayoutFormatting(ordered, true, 720).tabs).toEqual({ stops: [], defaultInterval: 48 });
  });

  it("projects an unformatted paragraph to single spacing with two-line widow control", () => {
    expect(projectWordParagraphLayoutFormatting(defaultWordParagraphFormatting, false)).toMatchObject({
      alignment: null, direction: null, snapToGrid: null, lineSpacing: null, naturalLineMetrics: false,
      pagination: { widows: 2, orphans: 2, lineFitsByText: true }, markTypography: null, decoration: null
    });
  });

  it("converts line spacing, pagination flags and paragraph-mark typography", () => {
    const formatting = resolveWordParagraphFormatting({
      spacing: { line: { rule: "auto", value: 360 } },
      pagination: { widowControl: false, keepNext: true, keepLines: true, pageBreakBefore: true },
      markFormatting: { fontSizePt: 12, color: "auto", fontFamily: "Arial" }
    });
    const projected = projectWordParagraphLayoutFormatting(formatting, true);

    expect(projected.lineSpacing).toEqual({ mode: "multiple", value: 1.5 });
    expect(projected.naturalLineMetrics).toBe(true);
    expect(projected.pagination).toEqual({ breakBefore: "page", keepTogether: true, keepWithNext: true, widows: 1, orphans: 1, lineFitsByText: true });
    expect(projected.markTypography).toMatchObject({ fontSize: 16, fontFamily: "Arial", color: null });
  });

  it("reports exact spacing in CSS pixels and keeps the signature stable", () => {
    const formatting = resolveWordParagraphFormatting({ spacing: { line: { rule: "exact", value: 300 } } });

    expect(projectWordParagraphLayoutFormatting(formatting, true).lineSpacing).toEqual({ mode: "exact", value: 20, exactBaselineRatio: 0.8 });
    expect(projectWordParagraphLayoutFormatting(formatting, true).signature)
      .toBe(projectWordParagraphLayoutFormatting(formatting, false).signature);
  });

  // Word groups neighbours by their four borders and effective start/end indents, not by the between border.
  it("keys paragraph border groups by borders and effective indents", () => {
    const pen = (color: string) => ({ style: "single", color, themeColor: null, themeTint: null, themeShade: null, sizeEighthPoints: 6, spacePoints: 4 });
    const key = (color: string, firstLine: number, between: string | null = null) => projectWordParagraphLayoutFormatting(resolveWordParagraphFormatting({
      borders: { top: pen(color), start: pen(color), bottom: pen(color), end: pen(color), between: between === null ? null : pen(between), bar: null },
      indentation: { start: { unit: "dxa", value: 360 }, end: null, firstLine: { unit: "dxa", value: firstLine } }
    }), true).decoration?.groupKey;
    expect(key("#C0392B", 0)).toBe(key("#C0392B", 420));
    expect(key("#C0392B", 0)).toBe(key("#C0392B", 0, "#2E86C1"));
    expect(key("#C0392B", 0)).not.toBe(key("#C0392B", -180));
    expect(key("#C0392B", 0)).not.toBe(key("#1E8449", 0));
  });
});
