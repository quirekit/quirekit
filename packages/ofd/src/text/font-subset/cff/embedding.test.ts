import { readFileSync } from "node:fs";
import { create } from "fontkit";
import { expect, it } from "vitest";
import { OFDDocument } from "../../../document/document";
import { digestOFDBytes } from "../../../resources/digest";
import { matchesOFDFontEvidence } from "./embedding";
import { subsetOFDArchiveFont } from "../archive";
import { subsetOFDFont } from "../subset";
import { validateSfntTableDirectory } from "../sfnt";

const message = "关于档案盘点的通知A";
const points = new Set(Array.from(message, ch => ch.codePointAt(0)!));

/** @param style - Bundled physical face. @returns New standalone program bytes. */
function read(style: string): Uint8Array {
  return Uint8Array.from(readFileSync(new URL(
    "../../../../node_modules/@embedpdf/fonts-sc/fonts/NotoSansHans-" + style + ".otf", import.meta.url)));
}

/** @param bytes - Font program. @returns Glyphs resolved by an independent CFF reader. */
function glyphs(bytes: Uint8Array) {
  const face = create(bytes as never);
  if ("fonts" in face) throw new Error("Standalone face expected");
  const cff = (face as unknown as { "CFF ": { topDict: { charset: {
    ranges: { first: number; nLeft: number; offset: number }[];
  } } } })["CFF "];
  return [...points].map(point => {
    const glyph = face.glyphForCodePoint(point);
    const range = cff.topDict.charset.ranges.find(r => glyph.id > r.offset && glyph.id <= r.offset + 1 + r.nLeft)!;
    return { cid: range.first + glyph.id - range.offset - 1, gid: glyph.id, width: glyph.advanceWidth, ink: glyph.path.toSVG() };
  });
}

for (const style of ["Regular", "Bold"]) {
  it("embeds " + style + " with identical glyphs under Unicode, explicit and CID lookup", async () => {
    const input = read(style), original = digestOFDBytes(input);
    const source = glyphs(input);
    expect(source.some(g => g.cid !== g.gid)).toBe(true);
    const embedded = OFDDocument.create().embedFont(input, { fontName: "Noto Sans Hans" }).data!;
    const encoded = digestOFDBytes(embedded);
    expect(matchesOFDFontEvidence(original, encoded)).toBe(true);
    expect(matchesOFDFontEvidence(encoded, original)).toBe(true);
    expect(matchesOFDFontEvidence(original, undefined)).toBe(false);
    expect(matchesOFDFontEvidence(digestOFDBytes(read(style === "Regular" ? "Bold" : "Regular")), encoded)).toBe(false);
    const expected = source.map(g => ({ ...g, cid: g.gid }));
    expect(glyphs(embedded)).toEqual(expected);
    const initial = validateSfntTableDirectory(input);
    for (const [tag, table] of validateSfntTableDirectory(embedded)) {
      if (tag !== "CFF " && tag !== "head") expect(Buffer.from(table).equals(initial.get(tag)!)).toBe(true);
    }
    // Also archive a pre-existing file whose full font predates the portable encoding.
    for (const data of [input, embedded]) {
      const archived = await subsetOFDArchiveFont(data, points, new Set(source.map(g => g.gid)));
      expect(glyphs(archived)).toEqual(expected);
      const accepted = await subsetOFDArchiveFont(archived, points, new Set(source.map(g => g.gid)));
      expect(digestOFDBytes(accepted)).toBe(digestOFDBytes(archived));
      const program = await subsetOFDFont(data, { codePoints: points });
      expect(matchesOFDFontEvidence(original, digestOFDBytes(program))).toBe(false);
      const compact = glyphs(program);
      expect(compact.map(g => g.cid)).toEqual(compact.map(g => g.gid));
      expect(compact.map(g => [g.width, g.ink])).toEqual(source.map(g => [g.width, g.ink]));
    }
    expect(digestOFDBytes(input)).toEqual(original);
  }, 30000);
}

it("leaves an unrecognized program with a matching name untouched", () => {
  const data = read("Regular");
  const head = validateSfntTableDirectory(data).get("head")!;
  head[35] = head[35]! ^ 1;
  const embedded = OFDDocument.create().embedFont(data, { fontName: "Noto Sans Hans" });
  expect(Buffer.from(embedded.data!).equals(data)).toBe(true);
});
