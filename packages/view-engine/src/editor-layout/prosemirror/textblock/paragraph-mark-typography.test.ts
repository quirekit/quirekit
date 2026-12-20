import type { QuireMarkCanvasStyle } from "@quirekit/core";
import { Schema } from "@quirekit/pm";
import { describe, expect, it } from "vitest";
import { resolveQuireNumberingMarkerInheritanceTypography } from "./paragraph-mark-typography";

const schema = new Schema({
  nodes: { doc: { content: "paragraph+" }, paragraph: { content: "text*" }, text: {} },
  marks: { slots: { attrs: { style: { default: {} } } } }
});
const resolveMarkQuireStyle = (mark: { readonly attrs: Record<string, unknown> }) => mark.attrs.style as QuireMarkCanvasStyle;
const markTypography = {
  bold: true, italic: null, fontSize: 16, fontFamily: "Mark Latin", fontFamilyEastAsia: "Mark East Asia",
  fontFamilyComplexScript: null, fontSelectionHint: "eastAsia", underline: null, strike: null, color: null
};

describe("numbering marker inheritance from the paragraph mark", () => {
  it("keeps every paragraph-mark script slot and the hint beside the inherited font", () => {
    const node = schema.node("paragraph", null, [schema.text("正文")]);
    const inherited = resolveQuireNumberingMarkerInheritanceTypography(
      { node, font: "16px Body", resolveMarkQuireStyle }, { fontFamilyEastAsia: "Style East Asia", languageEastAsia: "zh-CN" }, markTypography
    );

    // A marker such as “五、” picks its family from these slots, not from the Latin-only font.
    expect(inherited).toMatchObject({
      font: "bold 16px \"Mark Latin\"",
      fontSet: { latin: "Mark Latin", eastAsia: "Mark East Asia" },
      fontSelectionHint: "eastAsia",
      languageEastAsia: "zh-CN"
    });
  });

  it("inherits the first run's slots when the paragraph mark has no formatting", () => {
    const style: QuireMarkCanvasStyle = { fontFamilyLatin: "Run Latin", fontFamilyEastAsia: "Run East Asia", fontSelectionHint: "default" };
    const node = schema.node("paragraph", null, [schema.text("正文", [schema.mark("slots", { style })])]);
    const inherited = resolveQuireNumberingMarkerInheritanceTypography({ node, font: "16px Body", resolveMarkQuireStyle }, null, null);

    expect(inherited.fontSet).toMatchObject({ latin: "Run Latin", eastAsia: "Run East Asia" });
    expect(inherited.fontSelectionHint).toBe("default");
  });
});
