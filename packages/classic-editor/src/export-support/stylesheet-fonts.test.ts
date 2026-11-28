import { describe, expect, it } from "vitest";
import { readClassicEditorStylesheetFontFaces } from "./stylesheet-fonts";
import type { ClassicStylesheetRule } from "./types";

/**
 * @param declarations - Font-face descriptors.
 * @returns A `@font-face` rule.
 */
const face = (declarations: Record<string, string>): ClassicStylesheetRule => ({
  type: 5, style: { getPropertyValue: (name: string) => declarations[name] ?? "" }
});

describe("style-sheet font faces", () => {
  it("reads static faces through imports and media rules, skipping variable and unreadable sheets", () => {
    const medium = face({ "font-family": "\"Noto Sans SC\"", "font-weight": "500", "unicode-range": "U+4E00-4E3F",
      src: "url(./files/noto-sans-sc-500.woff2) format(\"woff2\"), url(./files/noto-sans-sc-500.woff) format(\"woff\")" });
    const variable = face({ "font-family": "Inter", "font-weight": "100 900", src: "url(inter.woff2) format(\"woff2\")" });
    const imported = { type: 3, styleSheet: { href: "https://cdn.example/fonts/serif.css",
      cssRules: [face({ "font-family": "Noto Serif SC", "font-weight": "bold", "font-style": "italic", src: "url(serif-700.woff2) format(\"woff2\")" })] } };
    const crossOrigin = { href: "https://other.example/a.css", get cssRules(): never { throw new Error("SecurityError"); } };

    expect(readClassicEditorStylesheetFontFaces({ baseURI: "https://app.example/editor/",
      styleSheets: [{ href: null, cssRules: [medium, variable, { type: 4, cssRules: [imported] }] }, crossOrigin] })).toEqual([
      { family: "Noto Sans SC", weight: 500, italic: false, url: "https://app.example/editor/files/noto-sans-sc-500.woff2", unicodeRange: "U+4E00-4E3F",
        acceptedSubstitutions: expect.arrayContaining(["黑体", "Microsoft YaHei"]) },
      { family: "Noto Serif SC", weight: 700, italic: true, url: "https://cdn.example/fonts/serif-700.woff2",
        acceptedSubstitutions: expect.arrayContaining(["宋体", "SimSun"]) }
    ]);
  });

  it("marks an open Fangsong as standing in for the document's Fangsong names", () => {
    const fangsong = face({ "font-family": "'Zhuque Fangsong'", "font-weight": "400", src: "url(zq.woff2) format('woff2')" });
    expect(readClassicEditorStylesheetFontFaces({ baseURI: "https://app.example/", styleSheets: [{ href: null, cssRules: [fangsong] }] })[0]?.acceptedSubstitutions)
      .toEqual(expect.arrayContaining(["仿宋", "FangSong", "FangSong_GB2312"]));
  });
});
