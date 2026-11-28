import { describe, expect, it } from "vitest";
import { encodeSealPng, findSealPreset, layoutSeal, sealArtworkToSvg, sealCodeMetrics, sealPresets, sealRed, sealSongFonts } from "./index";
import type { SealDesign, SealGlyph, SealPolygon } from "./index";

/** @param design - Design. @returns Its glyphs in paint order. */
const glyphs = (design: SealDesign): SealGlyph[] => layoutSeal(design).primitives.filter((item): item is SealGlyph => item.kind === "glyph");

const company: SealDesign = { shape: "circle", width: 42, height: 42, border: 1.2, color: sealRed, name: { text: "示例科技有限公司" },
  centre: { kind: "star", diameter: 14 }, code: "4403030000001", fonts: sealSongFonts };

describe("seal layout", () => {
  it("spreads arc text symmetrically about the top and keeps it upright", () => {
    const name = glyphs(company).slice(0, 8);
    expect(name.map(glyph => glyph.text).join("")).toBe("示例科技有限公司");
    for (let index = 0; index < 4; index++) {
      const left = name[index]!, right = name[7 - index]!;
      expect(left.x + right.x).toBeCloseTo(42, 6);
      expect(left.y).toBeCloseTo(right.y, 6);
      expect(left.rotate).toBeCloseTo(-right.rotate, 6);
    }
    // Reading left to right, the characters climb towards the top and descend after it.
    expect(name[0]!.x).toBeLessThan(name[7]!.x);
    expect(name[0]!.rotate).toBeLessThan(0);
  });

  it("sets the code at the height, width, pitch and inset DB4403/T 383.6 6.2 gives", () => {
    const code = glyphs(company).slice(8);
    expect(code.map(glyph => glyph.text).join("")).toBe("4403030000001");
    const radius = 21 - 1.2 - sealCodeMetrics.inset - sealCodeMetrics.height / 2;
    for (const digit of code) expect(Math.hypot(digit.x - 21, digit.y - 21)).toBeCloseTo(radius, 2);
    expect(code[0]!.size * 0.716).toBeCloseTo(1.5, 6);
    expect(code[0]!.size * 0.556 * code[0]!.scaleX).toBeCloseTo(1.2, 6);
    // Neighbouring digits are 2 mm apart along the arc, within a hundredth of a millimetre as a chord.
    expect(Math.hypot(code[1]!.x - code[0]!.x, code[1]!.y - code[0]!.y)).toBeCloseTo(2, 2);
    // Read left to right along the bottom, upright towards the centre.
    expect(code[0]!.x).toBeLessThan(code[12]!.x);
    expect(code[6]!.rotate % 360).toBeCloseTo(0, 6);
    expect(code[6]!.y).toBeGreaterThan(21);
  });

  it("draws the star with its points on the given diameter", () => {
    const star = layoutSeal(company).primitives.find((item): item is SealPolygon => item.kind === "polygon")!;
    expect(star.points).toHaveLength(10);
    for (const [x, y] of star.points.filter((_, index) => index % 2 === 0)) expect(Math.hypot(x - 21, y - 21)).toBeCloseTo(7, 6);
    expect(star.points[0]![1]).toBeCloseTo(14, 6);
  });

  it("narrows long names to the arc and fits lines to the width inside the border", () => {
    const { code: _code, ...withoutCode } = company;
    const long = glyphs({ ...withoutCode, name: { text: "示例省示例市示例区示例街道示例科技发展股份有限公司" } });
    expect(long.every(glyph => glyph.scaleX < 0.8)).toBe(true);
    const contract = findSealPreset("contract")!.design("示例科技有限公司"), line = glyphs(contract).slice(-5);
    expect(line.map(glyph => glyph.text).join("")).toBe("合同专用章");
    expect(line[4]!.x - line[0]!.x).toBeLessThan(40);
  });

  it("keeps the arc text above the line below the star and the centre text inside the arc text", () => {
    const design = { ...findSealPreset("legal-name")!.design("淄博市周村区自然资源局"), lines: [{ text: "不动产登记专用章" }] };
    const all = glyphs(design), arc = all.slice(0, 11), line = all.slice(11);
    const lowest = Math.max(...arc.map(glyph => glyph.y + glyph.size / 2));
    expect(lowest).toBeLessThan(line[0]!.y - line[0]!.size / 2);
    const invoice = glyphs(findSealPreset("invoice")!.design("示例科技有限公司")), number = invoice.filter(glyph => /\d/u.test(glyph.text));
    const ends = invoice.slice(0, 8).filter(glyph => Math.abs(glyph.y - 15) < 4);
    expect(Math.max(...number.map(glyph => glyph.x))).toBeLessThan(Math.max(...ends.map(glyph => glyph.x - glyph.size / 2)));
  });

  it("fills square stamps in columns from right to left", () => {
    const stamp = glyphs(findSealPreset("personal-name")!.design("王一帅印"));
    expect(stamp.map(glyph => glyph.text)).toEqual(["王", "一", "帅", "印"]);
    expect(stamp[0]!.x).toBeGreaterThan(stamp[2]!.x);
    expect(stamp[0]!.y).toBeLessThan(stamp[1]!.y);
  });

  it("lays out every preset and writes millimetre SVG", () => {
    for (const preset of sealPresets) expect(layoutSeal(preset.design("示例单位 办公室")).primitives.length).toBeGreaterThan(1);
    const svg = sealArtworkToSvg(layoutSeal(company));
    expect(svg).toMatch(/^<svg xmlns="http:\/\/www.w3.org\/2000\/svg" width="42mm" height="42mm" viewBox="0 0 42 42">/u);
    expect(svg).toContain('fill="rgb(218, 37, 29)"');
    expect(svg).toContain(">示</text>");
    expect(() => layoutSeal({ ...company, width: 0 })).toThrow(RangeError);
  });
});

describe("seal PNG", () => {
  it("writes an 8-bit indexed, non-interlaced PNG with a transparent index and the resolution", async () => {
    const pixels = Uint8Array.of(0, 1, 1, 0, 1, 0);
    const png = await encodeSealPng({ width: 3, height: 2, pixels, ink: [218, 37, 29], dpi: 600 });
    const view = new DataView(png.buffer), text = (offset: number) => new TextDecoder().decode(png.subarray(offset, offset + 4));
    expect([...png.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
    expect([text(12), view.getUint32(16), view.getUint32(20), ...png.subarray(24, 29)]).toEqual(["IHDR", 3, 2, 8, 3, 0, 0, 0]);
    const chunks = new Map<string, Uint8Array>();
    for (let offset = 8; offset < png.length;) {
      const length = view.getUint32(offset);
      chunks.set(text(offset + 4), png.subarray(offset + 8, offset + 8 + length));
      offset += 12 + length;
    }
    expect(new DataView(chunks.get("pHYs")!.buffer, chunks.get("pHYs")!.byteOffset).getUint32(0)).toBe(23622);
    expect([...chunks.get("PLTE")!]).toEqual([255, 255, 255, 218, 37, 29]);
    expect([...chunks.get("tRNS")!]).toEqual([0, 255]);
    const raw = new Uint8Array(await new Response(new Blob([chunks.get("IDAT")!.slice()]).stream().pipeThrough(new DecompressionStream("deflate"))).arrayBuffer());
    expect([...raw]).toEqual([0, 0, 1, 1, 0, 0, 1, 0]);
    await expect(encodeSealPng({ width: 2, height: 2, pixels, ink: [0, 0, 0], dpi: 600 })).rejects.toThrow(RangeError);
  });
});
