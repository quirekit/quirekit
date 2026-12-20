import { readFileSync } from "node:fs";
import { create } from "fontkit";
import { expect, it } from "vitest";
import { subsetOFDArchiveFont, subsetOFDArchiveTrueType } from "./archive";
import { validateSfntTableDirectory } from "./sfnt";

const font = readFileSync(new URL("../../../node_modules/dejavu-fonts-ttf/ttf/DejaVuSans.ttf", import.meta.url));

it("preserves the original names and instructions in the archival TrueType subset", async () => {
  const original = create(font as unknown as Parameters<typeof create>[0]);
  if ("fonts" in original) throw new Error("The test font must be standalone.");
  const codePoints = new Set(Array.from("A Café", char => char.codePointAt(0)!));
  const glyphs = new Set([...codePoints].map(point => original.glyphForCodePoint(point).id));
  const bytes = await subsetOFDArchiveTrueType(font, codePoints, glyphs);
  const face = create(bytes as unknown as Parameters<typeof create>[0]);
  if ("fonts" in face) throw new Error("The archive subset must be standalone.");
  for (const id of glyphs) expect(face.getGlyph(id).name).toBe(original.getGlyph(id).name);
  const before = validateSfntTableDirectory(font), after = validateSfntTableDirectory(bytes);
  expect(after.get("name")).toEqual(new Uint8Array(before.get("name")!));
  for (const tag of ["cvt ", "fpgm", "prep", "gasp"]) expect(after.get(tag)).toEqual(new Uint8Array(before.get(tag)!));
  const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let checksum = 0;
  for (let index = 0; index < data.byteLength; index += 4) checksum = (checksum + data.getUint32(index)) >>> 0;
  expect(checksum).toBe(0xb1b0afba);
  expect(bytes.length).toBeLessThan(font.length / 4);
});

it("preserves CFF outlines, character codes and naming data in static archival fonts", async () => {
  const bytes = readFileSync(new URL("../../../node_modules/@embedpdf/fonts-sc/fonts/NotoSansHans-Regular.otf", import.meta.url));
  const source = create(bytes as never);
  if ("fonts" in source) throw new Error("The source must be a single face.");
  const points = new Set(Array.from("档案及签署凭证", character => character.codePointAt(0)!));
  const glyphs = new Set([...points].map(point => source.glyphForCodePoint(point).id));
  const subset = await subsetOFDArchiveFont(bytes, points, glyphs);
  const tables = validateSfntTableDirectory(subset);
  expect(tables.has("CFF ")).toBe(true);
  expect(tables.get("name")).toEqual(new Uint8Array(validateSfntTableDirectory(bytes).get("name")!));
  const face = create(subset as never);
  if ("fonts" in face) throw new Error("The subset must be a single face.");
  for (const id of glyphs) expect(face.getGlyph(id).path.toSVG()).toBe(source.getGlyph(id).path.toSVG());
  expect(subset.length).toBeLessThan(bytes.length);
});
