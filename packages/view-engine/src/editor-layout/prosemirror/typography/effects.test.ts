import { describe, expect, it } from "vitest";
import { Schema } from "@quirekit/pm";
import { TextStyle } from "@quirekit/extension-text-style";
import { resolveQuireCanvasGlyphEffects, type QuireMarkCanvasStyle } from "@quirekit/core";
import { resolveQuireMarkedColor } from "./paint";
import { styleDeltas } from "./shared";

const schema = new Schema({ nodes: { doc: { content: "text*" }, text: {} },
  marks: { textStyle: { attrs: Object.fromEntries(["outline", "shadow", "emboss", "imprint"].map(key => [key, { default: null }])) } } });

describe("independent glyph-effect overrides", () => {
  it("preserves inherited peers and imported combinations when changing one direct flag", () => {
    const mark = schema.mark("textStyle", { outline: true, emboss: false });
    expect(resolveQuireCanvasGlyphEffects(styleDeltas([mark], TextStyle.config.canvasStyle,
      { glyphEffects: ["shadow", "emboss", "imprint"] }))).toEqual(["outline", "shadow", "imprint"]);
  });

  it("keeps explicit false distinct from absence, and complete legacy replacement valid", () => {
    const absent = schema.mark("textStyle"), off = schema.mark("textStyle", { shadow: false });
    expect(resolveQuireCanvasGlyphEffects(styleDeltas([absent], TextStyle.config.canvasStyle, { glyphEffects: ["shadow"] }))).toEqual(["shadow"]);
    expect(resolveQuireCanvasGlyphEffects(styleDeltas([off], TextStyle.config.canvasStyle, { glyphEffects: ["shadow"] }))).toEqual([]);
    expect(resolveQuireCanvasGlyphEffects(styleDeltas([off], () => ({ glyphEffects: [] }), { glyphEffects: ["shadow"] }))).toEqual([]);
  });
});

describe("glyph color", () => {
  it("fills glyphs with a solid effect fill over any declared text color", () => {
    const resolve = (...styles: readonly QuireMarkCanvasStyle[]) =>
      resolveQuireMarkedColor([schema.mark("textStyle")], () => styles[1] ?? null, styles[0]);
    const solid = { textEffect: { fill: { kind: "solid", color: "#0000ff" } } } as const;
    expect(resolve({}, { color: "#ff0000", ...solid })).toBe("#0000ff");
    expect(resolve(solid, { color: "#ff0000" })).toBe("#0000ff");
    expect(resolve(solid, { color: "#ff0000", textEffect: { fill: { kind: "none" } } })).toBe("#ff0000");
    expect(resolve({ color: "#ff0000" }, { textEffect: { fill: { kind: "solid" } } })).toBe("#ff0000");
  });
});
