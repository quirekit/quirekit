import { describe, expect, it, vi } from "vitest";
import type { QuireJSONContent } from "@quirekit/core";
import type { Node as PMNode } from "@quirekit/pm";
import { readClassicDocumentFontNeeds, readClassicNodeFontNeeds } from "./needs";
import { preloadClassicDocumentFonts, startClassicDocumentFontPreload } from "./preload";

/**
 * @param families - Registered web-font families.
 * @param load - Load spy.
 * @param check - Readiness probe.
 * @returns Minimal FontFaceSet.
 */
function fontSet(families: readonly string[], load: (font: string, text: string) => Promise<unknown>,
  check: (font: string, text: string) => boolean = () => false): FontFaceSet {
  const faces = families.map(family => ({ family: `"${family}"` }));
  return { [Symbol.iterator]: () => faces[Symbol.iterator](), load, check } as unknown as FontFaceSet;
}


const document: QuireJSONContent = {
  type: "doc",
  attrs: { fontTheme: { body: { latin: "Calibri", eastAsia: "Calibri" } },
    wordStyleRegistry: { textDefaults: { fontFamilyEastAsia: "Microsoft YaHei" } },
    preservation: { rawXml: "<w:rFonts w:eastAsia=\"Ignored Font\"/>" } },
  content: [{ type: "paragraph", content: [
    { type: "text", text: "季度报告", marks: [{ type: "textStyle", attrs: { fontFamilyEastAsia: "宋体" } }] },
    { type: "text", text: "Total", marks: [{ type: "bold" }] }
  ] }]
};

/** Node-shaped view of {@link document}, as the mounted editor holds it. */
const node = {
  attrs: document.attrs,
  descendants(visit: (child: unknown) => void) {
    visit({ isText: false, attrs: {}, marks: [] });
    visit({ isText: true, text: "季度报告", attrs: {}, marks: [{ type: { name: "textStyle" }, attrs: { fontFamilyEastAsia: "宋体" } }] });
    visit({ isText: true, text: "Total", attrs: {}, marks: [{ type: { name: "bold" }, attrs: {} }] });
  }
} as unknown as PMNode;

describe("document font preloading", () => {
  it("reads requested families, distinct characters and bold use from formatting, not preserved source", () => {
    const needs = readClassicDocumentFontNeeds(document);
    expect(needs.families).toEqual(expect.arrayContaining(["Calibri", "Microsoft YaHei", "宋体"]));
    expect(needs.families).not.toContain("Ignored Font");
    expect([...needs.characters].sort().join("")).toBe([..."季度报告Total"].sort().join(""));
    expect(needs.bold).toBe(true);
  });

  it("loads only registered substitutes of requested families, for the document's characters", async () => {
    const load = vi.fn(async (_font: string, _text: string) => [] as unknown[]);
    await preloadClassicDocumentFonts(document, fontSet(["Noto Sans SC", "Noto Serif SC", "LXGW WenKai", "Carlito"], load));
    const requested = load.mock.calls.map(([font]) => font);
    expect(requested).toEqual(expect.arrayContaining(['16px "Noto Sans SC"', 'bold 16px "Noto Sans SC"', '16px "Noto Serif SC"', '16px "Carlito"']));
    expect(requested.some(font => font.includes("LXGW WenKai"))).toBe(false);
    expect(load.mock.calls.every(([, text]) => text.includes("季"))).toBe(true);
  });

  it("stops waiting at the bound or on cancellation, and skips documents without text", async () => {
    const never = vi.fn(() => new Promise<unknown>(() => {}));
    const started = Date.now();
    await preloadClassicDocumentFonts(document, fontSet(["Noto Sans SC"], never), 30);
    expect(Date.now() - started).toBeLessThan(1000);
    const controller = new AbortController();
    const pending = preloadClassicDocumentFonts(document, fontSet(["Noto Sans SC"], never), 60_000, controller.signal);
    controller.abort();
    await pending;
    const idle = vi.fn(async () => []);
    await preloadClassicDocumentFonts({ type: "doc", content: [] }, fontSet(["Noto Sans SC"], idle));
    expect(idle).not.toHaveBeenCalled();
  });

  it("reads the same needs from the mounted document node", () => {
    const fromNode = readClassicNodeFontNeeds(node);
    const fromJSON = readClassicDocumentFontNeeds(document);
    expect([...fromNode.families].sort()).toEqual([...fromJSON.families].sort());
    expect([...fromNode.characters].sort()).toEqual([...fromJSON.characters].sort());
    expect(fromNode.bold).toBe(true);
  });

  it("counts ruby annotation text as drawn characters", () => {
    const ruby: QuireJSONContent = { type: "doc", content: [{ type: "paragraph", content: [
      { type: "ruby", attrs: { annotation: "yǔ" }, content: [{ type: "text", text: "语" }] }
    ] }] };
    expect([...readClassicDocumentFontNeeds(ruby).characters].sort().join("")).toBe([..."语yǔ"].sort().join(""));
  });

  it("waits on mount only for faces that are not ready", async () => {
    const load = vi.fn(async (_font: string, _text: string) => [] as unknown[]);
    expect(startClassicDocumentFontPreload(node, undefined)).toBeUndefined();
    expect(startClassicDocumentFontPreload(node, fontSet(["Noto Sans SC"], load, () => true))).toBeUndefined();
    expect(startClassicDocumentFontPreload(node, fontSet(["LXGW WenKai"], load))).toBeUndefined();
    expect(load).not.toHaveBeenCalled();

    const pending = startClassicDocumentFontPreload(node,
      fontSet(["Noto Sans SC", "Carlito"], load, font => font.includes("Carlito")));
    expect(pending).toBeInstanceOf(Promise);
    await pending;
    expect(load.mock.calls.map(([font]) => font)).toEqual(['16px "Noto Sans SC"', 'bold 16px "Noto Sans SC"']);
  });

  it("loads a weight face name as its typographic family at that weight, for the runs that name it", async () => {
    const load = vi.fn(async (_font: string, _text: string) => [] as unknown[]);
    const weighted: QuireJSONContent = { type: "doc", content: [{ type: "paragraph", content: [
      { type: "text", text: "标题", marks: [{ type: "textStyle", attrs: { fontFamilyEastAsia: "Noto Sans SC SemiBold" } }] },
      { type: "text", text: "正文" }
    ] }] };
    expect(readClassicDocumentFontNeeds(weighted).runCharacters.get("Noto Sans SC SemiBold")).toBe("标题");
    await preloadClassicDocumentFonts(weighted, fontSet(["Noto Sans SC"], load));
    expect(load.mock.calls).toEqual([['600 16px "Noto Sans SC"', "标题田"]]);
  });

  it("does not check the font set again for a document whose preload completed", async () => {
    const load = vi.fn(async (_font: string, _text: string) => [] as unknown[]);
    const check = vi.fn(() => false);
    const fonts = fontSet(["Noto Sans SC"], load, check);
    await startClassicDocumentFontPreload(node, fonts);
    const checks = check.mock.calls.length;
    expect(startClassicDocumentFontPreload(node, fonts)).toBeUndefined();
    expect(check.mock.calls.length).toBe(checks);
  });
});
