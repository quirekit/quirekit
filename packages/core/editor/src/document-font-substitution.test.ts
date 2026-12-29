import { describe, expect, it } from "vitest";
import {
  normalizeQuireDocumentFontTable,
  resolveQuireFontSubstitutionCandidates
} from "./document-font-substitution";
import { quireDefaultDocumentFontTheme } from "./document-font-theme";

describe("document font substitution", () => {
  it("uses an open Simplified Chinese family for fresh documents", () => {
    expect(quireDefaultDocumentFontTheme).toEqual({
      body: {
        latin: "Calibri",
        eastAsia: "Noto Serif SC",
        complexScript: "Calibri",
        fallbacks: ["Noto Sans SC", "ui-sans-serif", "system-ui", "sans-serif"]
      },
      heading: {
        latin: "Calibri",
        eastAsia: "Noto Serif SC",
        complexScript: "Calibri",
        fallbacks: ["Noto Sans SC", "ui-sans-serif", "system-ui", "sans-serif"]
      }
    });
  });

  it("normalizes case-insensitive font entries and ordered alternates", () => {
    expect(normalizeQuireDocumentFontTable({
      fonts: [
        { family: " Calibri ", alternates: [" Carlito ", "", "CARLITO"] },
        { family: "calibri", alternates: ["Ignored duplicate"] },
        { family: "宋体" },
        { family: "" }
      ]
    })).toEqual({
      fonts: [
        { family: "Calibri", alternates: ["Carlito"] },
        { family: "宋体" }
      ]
    });
  });

  it("orders the requested family, document alternates, and host substitutes", () => {
    const fontTable = normalizeQuireDocumentFontTable({
      fonts: [{ family: "Calibri", alternates: ["Aptos", "Carlito"] }]
    });

    expect(resolveQuireFontSubstitutionCandidates({
      requestedFamily: "calibri",
      fontTable,
      rules: [{ requestedFamily: "Calibri", substitutes: ["Carlito", "Arial"] }]
    })).toEqual([
      { family: "calibri", source: "requested" },
      { family: "Aptos", source: "document-alternate" },
      { family: "Carlito", source: "document-alternate" },
      { family: "Arial", source: "metric-compatible" }
    ]);
  });

  it("uses the asset-free Calibri-compatible rule by default", () => {
    expect(resolveQuireFontSubstitutionCandidates({
      requestedFamily: "Calibri"
    })).toEqual([
      { family: "Calibri", source: "requested" },
      { family: "Carlito", source: "metric-compatible" }
    ]);
  });

  it.each([
    ["宋体", "Noto Serif SC"],
    ["SimSun", "Noto Serif SC"],
    ["方正小标宋简体", "Noto Serif SC"],
    ["方正小标宋_GBK", "Noto Serif SC"],
    ["微软雅黑", "Noto Sans SC"],
    ["Microsoft YaHei", "Noto Sans SC"],
    ["楷体", "LXGW WenKai"],
    ["KaiTi_GB2312", "LXGW WenKai"],
    ["仿宋", "Zhuque Fangsong"],
    ["FangSong_GB2312", "Zhuque Fangsong"]
  ])("appends the approved open substitute for %s", (requested, substitute) => {
    expect(resolveQuireFontSubstitutionCandidates({
      requestedFamily: requested
    })).toEqual([
      { family: requested, source: "requested" },
      { family: substitute, source: "metric-compatible" }
    ]);
  });

  it("falls back to the typographic family of a weight face name", () => {
    expect(resolveQuireFontSubstitutionCandidates({
      requestedFamily: "Noto Sans SC Light"
    })).toEqual([
      { family: "Noto Sans SC Light", source: "requested" },
      { family: "Noto Sans SC", source: "typographic-family" }
    ]);
  });

  it("keeps requested alternates before the typographic family and its substitutes", () => {
    const fontTable = normalizeQuireDocumentFontTable({
      fonts: [
        { family: "Calibri Light", alternates: ["Calibri Light Alt"] },
        { family: "Calibri", alternates: ["Calibri Alt"] }
      ]
    });

    expect(resolveQuireFontSubstitutionCandidates({
      requestedFamily: "Calibri Light",
      fontTable
    })).toEqual([
      { family: "Calibri Light", source: "requested" },
      { family: "Calibri Light Alt", source: "document-alternate" },
      { family: "Calibri", source: "typographic-family" },
      { family: "Calibri Alt", source: "document-alternate" },
      { family: "Carlito", source: "metric-compatible" }
    ]);
  });

  it("substitutes the typographic family of an Office weight face", () => {
    expect(resolveQuireFontSubstitutionCandidates({
      requestedFamily: "等线 Light"
    }).map((candidate) => candidate.family)).toEqual(["等线 Light", "等线", "Noto Sans SC"]);
  });

  it("rejects empty requests instead of inventing a logical font", () => {
    expect(resolveQuireFontSubstitutionCandidates({
      requestedFamily: "  "
    })).toEqual([]);
  });
});
