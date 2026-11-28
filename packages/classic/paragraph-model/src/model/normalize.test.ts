import { describe, expect, it } from "vitest";
import { defaultWordParagraphFormatting, resolveWordParagraphFormatting } from "./measurement";
import { normalizeWordParagraphFormatting } from "./normalize";

const dense = {
  ...defaultWordParagraphFormatting,
  styleId: "Heading1",
  alignment: "center",
  indentation: { start: { unit: "character", value: 200 }, end: null, firstLine: null },
  spacing: { ...defaultWordParagraphFormatting.spacing, before: { unit: "dxa", value: 120 } },
  pagination: { ...defaultWordParagraphFormatting.pagination, keepNext: true },
  markFormatting: { fontFamily: null, fontSizePt: null, bold: null, italic: null, color: null, underline: null, strike: null },
  tabs: [{ position: { unit: "dxa", value: 720 }, alignment: "start", leader: null }],
  preservation: { litAstAttrs: { textAlign: "center", custom: null }, tabsSnapshot: null, spacingSnapshot: { before: null } }
};

describe("normalizeWordParagraphFormatting", () => {
  it("drops null members but keeps objects, arrays and preservation verbatim", () => {
    expect(normalizeWordParagraphFormatting(dense)).toEqual({
      styleId: "Heading1",
      alignment: "center",
      indentation: { start: { unit: "character", value: 200 } },
      spacing: { before: { unit: "dxa", value: 120 } },
      pagination: { keepNext: true },
      documentGrid: {},
      eastAsianLayout: {},
      markFormatting: {},
      tabs: dense.tabs,
      preservation: dense.preservation
    });
  });

  it("resolves to exactly what the dense value resolves to", () => {
    for (const value of [dense, defaultWordParagraphFormatting, { styleId: "Normal" }, {}]) {
      expect(resolveWordParagraphFormatting(normalizeWordParagraphFormatting(value)))
        .toEqual(resolveWordParagraphFormatting(value));
    }
  });

  it("is idempotent and leaves non-records alone", () => {
    const sparse = normalizeWordParagraphFormatting(dense);
    expect(normalizeWordParagraphFormatting(sparse)).toEqual(sparse);
    expect(normalizeWordParagraphFormatting(null)).toBeNull();
    expect(normalizeWordParagraphFormatting(undefined)).toBeUndefined();
  });
});
