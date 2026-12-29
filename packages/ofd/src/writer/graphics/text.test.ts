import { readFileSync } from "node:fs";
import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { OFDDocument } from "../../document/document";
import type { OFDCharacterGlyphTransform } from "../../model/types";
import { openOFDSource } from "../../preservation";
import { readOFDScene } from "../../scene";

const bytes = readFileSync(new URL("../../../node_modules/dejavu-fonts-ttf/ttf/DejaVuSans.ttf", import.meta.url));

/** @param glyphTransforms - Object-wide Unicode positions. @returns Serialized ordinary OFD. */
async function write(glyphTransforms: readonly OFDCharacterGlyphTransform[]) {
  const doc = OFDDocument.create(), page = doc.addPage({ width: 100, height: 60 });
  page.drawText("A😀BC", { font: doc.embedFont(bytes, { fontName: "DejaVu Sans" }), size: 5,
    boundary: { x: 1, y: 2, width: 90, height: 20 }, glyphTransforms,
    codes: [{ x: 5, y: 7, text: "A😀", deltaX: [5] }, { x: 21, y: 7, text: "BC", deltaX: [4] }] });
  return doc.save();
}

describe("character transforms in positioned TextCodes", () => {
  it("splits a scalar-aligned mapping at each TextCode and reads it back with global positions", async () => {
    const data = await write([{ codePosition: 1, codeCount: 3, glyphs: [41, 42, 43] }]);
    const xml = strFromU8(unzipSync(data)["Doc_0/Pages/Page_0/Content.xml"]!).replace(/>\s+</gu, "><");
    expect(xml).toMatch(/CodePosition="1" CodeCount="1" GlyphCount="1"><ofd:Glyphs>41<.*?<ofd:TextCode [^>]+>A😀</u);
    expect(xml).toMatch(/<\/ofd:TextCode><ofd:CGTransform CodePosition="0" CodeCount="2" GlyphCount="2"><ofd:Glyphs>42 43<.*?<ofd:TextCode [^>]+>BC</u);
    const first = readOFDScene(openOFDSource(data)).pages[0]!.graphics[0]!;
    expect(first.kind === "text" && first.glyphTransforms).toEqual([
      { codePosition: 1, codeCount: 1, glyphs: [41] }, { codePosition: 2, codeCount: 2, glyphs: [42, 43] }
    ]);
  });

  it("keeps indivisible substitutions in their own code, even when supplied out of order", async () => {
    const data = await write([{ codePosition: 2, codeCount: 2, glyphs: [30] }, { codePosition: 0, codeCount: 1, glyphs: [21, 22] }]);
    const xml = strFromU8(unzipSync(data)["Doc_0/Pages/Page_0/Content.xml"]!).replace(/>\s+</gu, "><");
    expect(xml).toMatch(/CodePosition="0" CodeCount="1" GlyphCount="2".*?<\/ofd:TextCode><ofd:CGTransform CodePosition="0" CodeCount="2" GlyphCount="1"/u);
  });

  it("rejects clusters spanning codes, overlapping assignments and out-of-range mappings", async () => {
    const map = { codePosition: 1, codeCount: 2, glyphs: [21] };
    await expect(write([map]).then(() => true)).rejects.toThrow(/TextCode/u);
    await expect(write([{ ...map, codeCount: 1 }, { ...map, codeCount: 1 }])).rejects.toThrow(/overlap/u);
    await expect(write([{ ...map, codePosition: 4 }])).rejects.toThrow(/range/u);
  });
});
