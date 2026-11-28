import { readFileSync } from "node:fs";
import { create } from "fontkit";
import { expect, it } from "vitest";
import { subsetOFDArchiveTrueType } from "./archive";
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
