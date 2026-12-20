import type { QuireDocumentFontTheme } from "@quirekit/core";
import type { ResolvedWordNumberingMarker } from "../types";
import { describe, expect, it } from "vitest";
import {
  resolveWordNumberingMarkerTypography
} from "./marker/typography";
import { resolveWordNumberingMarkerImage } from "./marker/image";

const documentFontTheme: QuireDocumentFontTheme = {
  body: {
    latin: "Body Latin",
    eastAsia: "Body East Asia",
    complexScript: "Body Complex"
  },
  heading: {
    latin: "Heading Latin",
    eastAsia: "Heading East Asia",
    complexScript: "Heading Complex"
  }
};

const markerBase: ResolvedWordNumberingMarker = {
  position: 0,
  text: "1.",
  kind: "ordered",
  numId: "1",
  level: 0,
  suffix: "space",
  justification: "start",
  levelIndentation: { start: null, end: null, firstLine: null },
  indentation: { start: null, end: null, firstLine: null },
  checked: null
};

describe("Word numbering marker typography", () => {
  it.each([
    ["majorAscii", "Heading Latin"],
    ["majorHAnsi", "Heading Latin"],
    ["majorEastAsia", "Heading East Asia"],
    ["majorBidi", "Heading Complex"],
    ["minorAscii", "Body Latin"],
    ["minorHAnsi", "Body Latin"],
    ["minorEastAsia", "Body East Asia"],
    ["minorBidi", "Body Complex"]
  ] as const)("resolves %s through the document theme", (theme, expected) => {
    expect(resolveWordNumberingMarkerTypography(
      {
        ...markerBase,
        markerStyle: {
          fonts: {
            ascii: "Literal Marker",
            asciiTheme: theme
          }
        }
      },
      "16px Paragraph Font",
      documentFontTheme
    ).font).toBe(`16px "${expected}"`);
  });

  it("quotes a marker family that is not a CSS identifier", () => {
    expect(resolveWordNumberingMarkerTypography(
      { ...markerBase, markerStyle: { fonts: { ascii: "仿宋_GB2312;仿宋" } } },
      "16px Paragraph Font",
      undefined
    ).font).toBe('16px "仿宋_GB2312;仿宋"');
  });

  it("falls back from an unresolved theme slot to the matching literal family", () => {
    expect(resolveWordNumberingMarkerTypography(
      {
        ...markerBase,
        markerStyle: {
          fonts: {
            ascii: "Literal Marker",
            asciiTheme: "minorEastAsia"
          }
        }
      },
      "16px Paragraph Font",
      { body: { latin: "Body Latin" } }
    ).font).toBe('16px "Literal Marker"');
  });

  it.each([
    ["Symbol", "", "•"],
    ["Symbol", "·", "•"],
    ["Wingdings", "", "➢"],
    ["Wingdings", "Ø", "➢"],
    ["Wingdings", "", "▪"],
    ["Wingdings", "§", "▪"],
    ["Wingdings", "", "✓"],
    ["Wingdings", "", "❖"],
    ["Wingdings", "", "●"]
  ])("projects %s bullet %j to portable %s", (family, text, expected) => {
    const typography = resolveWordNumberingMarkerTypography(
      { ...markerBase, kind: "bullet", text, markerStyle: { fonts: { ascii: family, highAnsi: family } } },
      "14px Paragraph Font"
    );

    expect(typography).toMatchObject({ text: expected, font: "14px Paragraph Font" });
  });

  it("keeps the source glyph and symbol font when a code has no portable equivalent", () => {
    const typography = resolveWordNumberingMarkerTypography(
      { ...markerBase, kind: "bullet", text: "", markerStyle: { fonts: { ascii: "Wingdings" } } },
      "14px Paragraph Font"
    );

    expect(typography).toMatchObject({ text: "", font: "14px Wingdings" });
  });

  it("sizes a picture bullet from its shape and the marker font size like Word", () => {
    const marker: ResolvedWordNumberingMarker = {
      ...markerBase,
      kind: "bullet",
      text: "\uF0B7",
      pictureBullet: { src: "data:image/png;base64,AAAA", widthPt: 9, heightPt: 18 }
    };

    // Word draws a 9pt shape at 6.48pt beside 10.5pt text and at 14.16pt beside 21pt text.
    expect(resolveWordNumberingMarkerImage(marker, "14px Symbol")).toEqual({
      href: "data:image/png;base64,AAAA", width: 8.5, height: 17
    });
    expect(resolveWordNumberingMarkerImage(marker, "bold 28px Symbol")).toEqual({
      href: "data:image/png;base64,AAAA", width: 19, height: 38
    });
    expect(resolveWordNumberingMarkerImage(markerBase, "14px Symbol")).toBeUndefined();
  });

  it("keeps the inherited size for a picture bullet without an explicit font", () => {
    const typography = resolveWordNumberingMarkerTypography(
      { ...markerBase, kind: "bullet", text: "•", pictureBullet: { src: "data:image/png;base64,AAAA" } },
      "14px Paragraph Font"
    );

    expect(typography.font).toBe("14px Paragraph Font");
  });

  it("inherits paragraph-mark paint fields before marker-level overrides", () => {
    expect(resolveWordNumberingMarkerTypography(
      markerBase,
      "bold 16px Paragraph Font",
      undefined,
      {
        textColor: "#2563EB",
        textDecoration: ["underline", "line-through"]
      }
    )).toMatchObject({
      textColor: "#2563EB",
      textDecoration: ["underline", "line-through"]
    });

    expect(resolveWordNumberingMarkerTypography(
      {
        ...markerBase,
        markerStyle: {
          color: "#FF0000",
          underline: false,
          strike: true
        }
      },
      "bold 16px Paragraph Font",
      undefined,
      {
        textColor: "#2563EB",
        textDecoration: ["underline"]
      }
    )).toMatchObject({
      textColor: "#FF0000",
      textDecoration: ["line-through"]
    });
  });
});

describe("Word numbering marker script font slots", () => {
  const inheritance = { fontSet: { latin: "Mark Latin", eastAsia: "Mark East Asia" }, fontSelectionHint: "eastAsia" };
  const resolveFont = (text: string, markerStyle?: ResolvedWordNumberingMarker["markerStyle"]) => resolveWordNumberingMarkerTypography(
    { ...markerBase, text, ...(markerStyle === undefined ? {} : { markerStyle }) }, "bold 16px Paragraph Font", undefined, inheritance
  ).font;

  it("draws a counted East Asian marker with the paragraph mark's East Asian font", () => {
    // A level that only resets the hint keeps every inherited slot family.
    expect(resolveFont("五、", { fonts: { hint: "default" } })).toBe("bold 16px \"Mark East Asia\"");
  });

  it("keeps a digit marker on the Latin slot", () => {
    expect(resolveFont("1.")).toBe("bold 16px \"Mark Latin\"");
  });

  it("lets a level slot override the inherited family of that slot only", () => {
    expect(resolveFont("一、", { fonts: { eastAsia: "Level East Asia" } })).toBe("bold 16px \"Level East Asia\"");
    expect(resolveFont("a)", { fonts: { eastAsia: "Level East Asia" } })).toBe("bold 16px \"Mark Latin\"");
  });

  it("lists Latin before East Asian families for a mixed marker", () => {
    expect(resolveFont("第1条")).toBe("bold 16px \"Mark Latin\", \"Mark East Asia\"");
  });

  it("gives every script run of a mixed marker its own slot font", () => {
    const typography = resolveWordNumberingMarkerTypography(
      { ...markerBase, text: "第12条" }, "bold 16px Paragraph Font", undefined, inheritance
    );
    expect(typography.fontRuns).toEqual([
      { text: "第", font: "bold 16px \"Mark East Asia\"" },
      { text: "12", font: "bold 16px \"Mark Latin\"" },
      { text: "条", font: "bold 16px \"Mark East Asia\"" }
    ]);
    // A slot without a family keeps the paragraph family for its run.
    expect(resolveWordNumberingMarkerTypography({ ...markerBase, text: "1、" }, "16px Body", undefined,
      { fontSet: { eastAsia: "Mark East Asia" } }).fontRuns).toEqual([
      { text: "1", font: "16px Body" }, { text: "、", font: "16px \"Mark East Asia\"" }
    ]);
  });

  it("draws characters a right-to-left paragraph orders right to left in the complex-script font", () => {
    const rtl = { fontSet: { latin: "Mark Latin", complexScript: "Mark Complex" }, baseDirection: "rtl" as const };
    const runs = (text: string, direction: typeof rtl = rtl) =>
      resolveWordNumberingMarkerTypography({ ...markerBase, text }, "16px Body", undefined, direction).fontRuns;

    expect(runs("(1)")).toEqual([
      { text: "(", font: "16px \"Mark Complex\"" }, { text: "1", font: "16px \"Mark Latin\"" }, { text: ")", font: "16px \"Mark Complex\"" }
    ]);
    expect(runs("1.")).toEqual([{ text: "1", font: "16px \"Mark Latin\"" }, { text: ".", font: "16px \"Mark Complex\"" }]);
    // The same number in a left-to-right paragraph stays on the Latin slot.
    expect(runs("(1)", { ...rtl, baseDirection: "ltr" as never })).toBeUndefined();
  });

  it("keeps a single font when every run shares one family", () => {
    expect(resolveWordNumberingMarkerTypography({ ...markerBase, text: "第1条" }, "16px Body", undefined,
      { fontSet: { latin: "Same", eastAsia: "Same" } }).fontRuns).toBeUndefined();
  });

  it("keeps the paragraph family when no slot names one", () => {
    expect(resolveWordNumberingMarkerTypography({ ...markerBase, text: "五、" }, "16px Paragraph Font").font)
      .toBe("16px Paragraph Font");
  });
});
