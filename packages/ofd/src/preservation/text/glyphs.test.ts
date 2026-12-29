import { describe, expect, it } from "vitest";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { OFDDocument } from "../../index";
import { openOFDSource } from "../source";
import { readOFDScene } from "../../scene";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { create, type Font } from "fontkit";

/** Builds a small mapped producer fixture with unrelated lexical evidence.
 * @param mapping - Optional mapping XML.
 * @returns Complete source package.
 */
async function fixture(mapping = '<ofd:CGTransform CodePosition="0" CodeCount="2" GlyphCount="2"><ofd:Glyphs>7 9</ofd:Glyphs></ofd:CGTransform>'): Promise<Uint8Array> {
  const document = OFDDocument.create();
  const font = document.embedFont(undefined, { fontName: "Mapped Sans" });
  document.addPage({ width: 210, height: 297 }).drawText("AB", {
    font, size: 4, boundary: { x: 20, y: 30, width: 80, height: 40 },
    codes: [{ text: "AB", x: 0, y: 4, deltaX: [4] }]
  });
  const entries = unzipSync(await document.save());
  const path = Object.keys(entries).find(value => value.endsWith("/Content.xml"))!;
  entries[path] = strToU8(strFromU8(entries[path]!).replace("</ofd:TextObject>", `${mapping}</ofd:TextObject><!-- retained -->`));
  return zipSync(entries);
}

describe("one-to-one source glyph mappings", () => {
  it("indexes supported mappings and changes text and glyph IDs atomically", async () => {
    const bytes = await fixture();
    const source = openOFDSource(bytes), object = source.objects[0]!;
    expect(object.text?.editable).toBe(true);
    expect(object.text?.glyphs).toEqual([7, 9]);
    expect(() => source.apply([{ type: "set-text-code", key: object.key, index: 0,
      code: { text: "XYZ", x: 0, y: 4, deltaX: [3, 3] } }])).toThrow(/glyph IDs/u);
    const edited = source.apply([{ type: "set-text-code", key: object.key, index: 0,
      code: { text: "XYZ", x: 0, y: 4, deltaX: [3, 3] }, glyphs: [10, 11, 12] }]);
    const reopened = openOFDSource(edited.save());
    expect(reopened.objects[0]?.text?.glyphs).toEqual([10, 11, 12]);
    expect(reopened.objects[0]?.text?.codes[0]?.text).toBe("XYZ");
    expect(strFromU8(reopened.readEntry(object.pagePath)!)).toContain("<!-- retained -->");
    expect(source.save()).toEqual(bytes);
    const restored = edited.apply([{ type: "set-text-code", key: object.key, index: 0,
      code: object.text!.codes[0]!, glyphs: object.text!.glyphs! }]);
    expect(restored.save()).toEqual(bytes);
  });

  it("rejects incomplete, overlapping and many-to-one mappings", async () => {
    for (const mapping of [
      '<ofd:CGTransform CodePosition="0"><ofd:Glyphs>7</ofd:Glyphs></ofd:CGTransform>',
      '<ofd:CGTransform CodePosition="0" CodeCount="2"><ofd:Glyphs>7</ofd:Glyphs></ofd:CGTransform>',
      '<ofd:CGTransform CodePosition="0" CodeCount="2" GlyphCount="2"><ofd:Glyphs>7 9</ofd:Glyphs></ofd:CGTransform><ofd:CGTransform CodePosition="1"><ofd:Glyphs>9</ofd:Glyphs></ofd:CGTransform>'
    ]) expect(openOFDSource(await fixture(mapping)).objects[0]?.text?.editable).toBe(false);
  });

  it("replaces a mapped template with complete multiline glyph evidence", async () => {
    const source = openOFDSource(await fixture()), object = source.objects[0]!;
    const result = source.apply([{ type: "replace-text-objects", anchorKey: object.key, keys: [object.key], objects: [
      { id: object.id, templateKey: object.key, boundary: object.boundary, size: 4,
        codes: [{ text: "A", x: 0, y: 4 }, { text: "BC", x: 0, y: 10, deltaX: [4] }], glyphs: [7, 9, 13] }
    ] }]);
    expect(openOFDSource(result.save()).objects[0]?.text?.glyphs).toEqual([7, 9, 13]);
    expect(() => source.apply([{ type: "set-text-code", key: object.key, index: 0,
      code: { text: "C", x: 0, y: 4 }, glyphs: [1, 2] }])).toThrow();
    expect(source.modified).toBe(false);
  });
});

/** Builds a two-line object whose mappings are inserted by the caller.
 * @param place - Rewrites the TextObject body to add mappings.
 * @param bytes - Optional embedded font bytes; a logical font otherwise.
 * @returns Complete source package.
 */
async function twoLines(place: (body: string) => string = body => body, bytes?: Uint8Array): Promise<Uint8Array> {
  const document = OFDDocument.create();
  const font = document.embedFont(bytes, { fontName: "Mapped Sans" });
  document.addPage({ width: 210, height: 297 }).drawText("AB中", {
    font, size: 4, boundary: { x: 20, y: 30, width: 80, height: 40 },
    codes: [{ text: "AB", x: 0, y: 4, deltaX: [4] }, { text: "中", x: 0, y: 10 }]
  });
  const entries = unzipSync(await document.save());
  const path = Object.keys(entries).find(value => value.endsWith("/Content.xml"))!;
  entries[path] = strToU8(strFromU8(entries[path]!).replace(/(<ofd:TextObject\b[^>]*>)([\s\S]*?)(<\/ofd:TextObject>)/u,
    (_match, open: string, body: string, close: string) => open + place(body) + close));
  return zipSync(entries);
}

/** @param position - CodePosition. @param glyphs - Mapped IDs. @returns One mapping element. */
function mapping(position: number, glyphs: readonly number[]): string {
  return `<ofd:CGTransform CodePosition="${position}" CodeCount="${glyphs.length}" GlyphCount="${glyphs.length}"><ofd:Glyphs>${glyphs.join(" ")}</ofd:Glyphs></ofd:CGTransform>`;
}

/** @param body - TextObject body. @param index - TextCode index. @param value - Inserted XML. @returns Body with the value before that TextCode. */
function beforeCode(body: string, index: number, value: string): string {
  let seen = -1;
  return body.replace(/<ofd:TextCode\b/gu, match => ++seen === index ? value + match : match);
}

/** @param bytes - Package. @returns Mappings the scene reader gives the first page's text, in the object's scalar stream. */
function sceneMappings(bytes: Uint8Array): unknown[] {
  return readOFDScene(openOFDSource(bytes)).pages[0]!.graphics.flatMap(item => item.kind === "text" ? item.glyphTransforms : []);
}

/** @returns Font bytes with a real cmap. */
function notoSans(): Uint8Array {
  const require = createRequire(import.meta.url);
  return readFileSync(resolve(dirname(require.resolve("@embedpdf/fonts-sc")), "../fonts/NotoSansHans-Regular.otf"));
}

describe("CGTransform placement across several TextCodes", () => {
  it("counts a mapping within the TextCode that follows it, as the standard defines", async () => {
    const source = openOFDSource(await twoLines(body => beforeCode(beforeCode(body, 1, mapping(0, [30])), 0, mapping(1, [21]) + mapping(0, [20]))));
    expect(source.objects[0]?.text?.glyphs).toEqual([20, 21, 30]);
    expect(sceneMappings(await twoLines(body => beforeCode(body, 1, mapping(0, [30]))))).toEqual([{ codePosition: 2, codeCount: 1, glyphs: [30] }]);
  });

  it("moves a run with partial local mappings without granting character or spacing edits", async () => {
    const part = mapping(1, [27]);
    const bytes = await twoLines(body => beforeCode(body, 0, part));
    const source = openOFDSource(bytes), object = source.objects[0]!;
    expect(object.text?.editable).toBe(false);
    const code = { ...object.text!.codes[0]!, x: 2, y: 5 };
    const shift = { type: "set-text-code" as const, key: object.key, index: 0, code };
    const edited = source.apply([shift]);
    expect(strFromU8(edited.readEntry(object.pagePath)!)).toContain(part);
    const reopened = openOFDSource(edited.save());
    expect(reopened.objects[0]?.text?.codes).toEqual([code, object.text!.codes[1]]);
    expect(sceneMappings(edited.save())).toEqual([{ codePosition: 1, codeCount: 1, glyphs: [27] }]);
    expect(source.save()).toEqual(bytes);
    for (const change of [{ code: { ...code, text: "AC" } }, { code: { ...code, deltaX: [3] } },
      { glyphs: [27, 28] }, { readDirection: 90 as const }]) {
      expect(() => edited.apply([{ ...shift, ...change }])).toThrow();
    }

    for (const invalid of [await twoLines(body => beforeCode(body, 0, part + part)),
      await twoLines(body => body + part), await twoLines(body => beforeCode(body, 0, part.replace('CodeCount="1"', 'CodeCount="2"')))]) {
      const restricted = openOFDSource(invalid);
      expect(() => restricted.apply([{ ...shift, key: restricted.objects[0]!.key }])).toThrow(/CGTransform/u);
    }
  });

  it.each(["deltaX", "deltaY"])("preserves explicit zero %s through save, reopen and reversal", async axis => {
    const bytes = await twoLines(body => body.replace(/ DeltaX="4"/u, ""));
    const source = openOFDSource(bytes), object = source.objects[0]!, initial = object.text!.codes[0]!;
    expect(initial).toEqual({ text: "AB", x: 0, y: 4 });
    const change = { type: "set-text-code" as const, key: object.key, index: 0 };
    const code = { ...initial, [axis]: [0] };
    const zero = source.apply([{ ...change, code }]);
    expect(zero.modified).toBe(true);
    expect(openOFDSource(zero.save()).objects[0]?.text?.codes[0]).toEqual(code);
    expect(zero.apply([{ ...change, code: initial }]).save()).toEqual(bytes);
    const absent = openOFDSource(zero.save()).apply([{ ...change, code: { ...initial, x: 3 } }]);
    expect(openOFDSource(absent.save()).objects[0]?.text?.codes[0]).toEqual({ ...initial, x: 3 });
  });

  const spacing = [
    { axes: "neither", xml: "", offsets: {} },
    { axes: "X", xml: ' DeltaX="0"', offsets: { deltaX: [0] } },
    { axes: "Y", xml: ' DeltaY="0"', offsets: { deltaY: [0] } },
    { axes: "both", xml: ' DeltaX="0" DeltaY="0"', offsets: { deltaX: [0], deltaY: [0] } }
  ] as const;

  it.each(spacing)("preserves the declared zero axes ($axes) when moving a partially mapped run", async initial => {
    const bytes = await twoLines(body => beforeCode(body.replace(' DeltaX="4"', initial.xml), 0, mapping(1, [30])));
    const source = openOFDSource(bytes), object = source.objects[0]!;
    const target = { type: "set-text-code" as const, key: object.key, index: 0 };
    const original = { text: "AB", x: 0, y: 4, ...initial.offsets };
    expect(object.text?.codes[0]).toEqual(original);
    const shifted = source.apply([{ ...target, code: { ...original, y: 5 } }]);

    // Exercise both the no-op check and origin-only permission on the original and a pending revision.
    for (const current of [source, shifted]) {
      const { text, x, y } = current.objects[0]!.text!.codes[0]!;
      for (const next of spacing) for (const dx of [0, 2]) {
        const code = { text, x: x + dx, y, ...next.offsets };
        if (initial.axes !== next.axes) {
          expect(() => current.apply([{ ...target, code }])).toThrow(/Partial CGTransform/u);
          continue;
        }
        const edited = current.apply([{ ...target, code }]), saved = edited.save();
        expect(edited.objects[0]?.text?.codes[0]).toEqual(code);
        expect(openOFDSource(saved).objects[0]?.text?.codes[0]).toEqual(code);
        expect(sceneMappings(saved)).toEqual([{ codePosition: 1, codeCount: 1, glyphs: [30] }]);
        expect(edited.apply([{ ...target, code: original }]).save()).toEqual(bytes);
      }
    }
  });

  it("still reads whole-object positions written after the last TextCode or ahead of the first", async () => {
    expect(openOFDSource(await twoLines(body => body + mapping(0, [20, 21, 30]))).objects[0]?.text?.glyphs).toEqual([20, 21, 30]);
    expect(openOFDSource(await twoLines(body => beforeCode(body, 0, mapping(0, [20, 21, 30])))).objects[0]?.text?.glyphs).toEqual([20, 21, 30]);
    expect(sceneMappings(await twoLines(body => beforeCode(body, 0, mapping(0, [20, 21, 30]))))).toEqual([{ codePosition: 0, codeCount: 3, glyphs: [20, 21, 30] }]);
  });

  it("writes each TextCode's mapping before it when glyph IDs cannot come from a cmap", async () => {
    const source = openOFDSource(await twoLines(body => body + mapping(0, [20, 21, 30]))), object = source.objects[0]!;
    const saved = source.apply([{ type: "replace-text-objects", anchorKey: object.key, keys: [object.key], objects: [
      { id: object.id, templateKey: object.key, boundary: object.boundary, size: 4,
        codes: [{ text: "A", x: 0, y: 4 }, { text: "BC", x: 0, y: 10, deltaX: [4] }], glyphs: [7, 9, 13] }] }]);
    const xml = strFromU8(saved.readEntry(object.pagePath)!);
    expect(xml).toMatch(new RegExp(`${mapping(0, [7])}<ofd:TextCode[^>]*>A</ofd:TextCode>${mapping(0, [9, 13])}<ofd:TextCode[^>]*>BC</ofd:TextCode>`, "u"));
    expect(openOFDSource(saved.save()).objects[0]?.text?.glyphs).toEqual([7, 9, 13]);
  });

  it("leaves the mapping out when every glyph is the embedded font's cmap glyph", async () => {
    const bytes = notoSans(), face = create(bytes as unknown as Parameters<typeof create>[0]) as Font;
    const cmap = (text: string) => Array.from(text).map(character => face.glyphForCodePoint(character.codePointAt(0)!).id);
    const source = openOFDSource(await twoLines(body => body + mapping(0, cmap("AB中")), bytes)), object = source.objects[0]!;
    const replace = (glyphs: number[]) => source.apply([{ type: "replace-text-objects", anchorKey: object.key, keys: [object.key], objects: [
      { id: object.id, templateKey: object.key, boundary: object.boundary, size: 4,
        codes: [{ text: "中A", x: 0, y: 4, deltaX: [4] }, { text: "B", x: 0, y: 10 }], glyphs }] }]);
    const plain = replace(cmap("中AB"));
    expect(strFromU8(plain.readEntry(object.pagePath)!)).not.toContain("CGTransform");
    expect(openOFDSource(plain.save()).objects[0]?.text?.glyphs).toBeUndefined();
    const substituted = replace([...cmap("中A"), 1]);
    expect(strFromU8(substituted.readEntry(object.pagePath)!).match(/CGTransform CodePosition/gu)).toHaveLength(2);
    expect(openOFDSource(substituted.save()).objects[0]?.text?.glyphs).toEqual([...cmap("中A"), 1]);
  }, 30_000);
});
