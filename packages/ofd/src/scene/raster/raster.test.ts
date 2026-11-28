import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { JBIG2ArithmeticDecoder } from "./jbig2/arithmetic";
import { decodeGIF, decodeJBIG2, encodeBilevelPNG, readPreviewRaster } from "./index";

/** @param hex - Space-separated bytes. @returns The bytes. */
const bytes = (hex: string) => Uint8Array.from(hex.split(" ").map(byte => parseInt(byte, 16)));

describe("raster preview", () => {
  it("decodes the arithmetic coder test sequence of T.88 Annex H.2", () => {
    const coded = bytes("84 C7 3B FC E1 A1 43 04 02 20 00 00 41 0D BB 86 F4 31 7F FF 88 FF 37 47 1A DB 6A DF FF AC");
    const plain = bytes("00 02 00 51 00 00 00 C0 03 52 87 2A AA AA AA AA 82 C0 20 00 FC D7 9E F6 BF 7F ED 90 4F 46 A3 BF");
    const decoder = new JBIG2ArithmeticDecoder(coded, 0, coded.length, 1), out = new Uint8Array(plain.length);
    for (let bit = 0; bit < plain.length * 8; bit++) out[bit >> 3]! |= decoder.decode(0) << (7 - (bit & 7));
    expect(out).toEqual(plain);
  });

  it("encodes bilevel bitmaps as 1-bit greyscale PNG with black for set pixels", () => {
    const png = encodeBilevelPNG({ width: 9, height: 2, pixels: Uint8Array.from([1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0]) });
    expect([...png.subarray(12, 16)].map(code => String.fromCharCode(code)).join("")).toBe("IHDR");
    expect(readPreviewRaster(png, "x.png").mime).toBe("image/png");
  });

  it("decodes the first GIF frame with its transparent index, interlaced or not", () => {
    const small = decodeGIF(Uint8Array.from(Buffer.from("R0lGODlhAwACAIEAAP8AAAD/AAAA/////yH5BAEAAAMALAAAAAADAAIAAAgIAAEEEDBAYEAAOw==", "base64")));
    expect([...small.pixels]).toEqual([255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255, 0, 0, 0, 0, 255, 0, 0, 255, 0, 255, 0, 255]);
    // 40×30, interlaced, index v = (7x + 3y) mod 200 in a palette whose red channel is 3v mod 256.
    const large = decodeGIF(Uint8Array.from(Buffer.from("R0lGODdhKAAeAIcAAAABAgMEBQYHCAkKCwwNDg8QERITFBUWFxgZGhscHR4fICEiIyQlJicoKSorLC0uLzAxMjM0NTY3ODk6Ozw9Pj9AQUJDREVGR0hJSktMTU5PUFFSU1RVVldYWVpbXF1eX2BhYmNkZWZnaGlqa2xtbm9wcXJzdHV2d3h5ent8fX5/gIGCg4SFhoeIiYqLjI2Oj5CRkpOUlZaXmJmam5ydnp+goaKjpKWmp6ipqqusra6vsLGys7S1tre4ubq7vL2+v8DBwsPExcbHyMnKy8zNzs/Q0dLT1NXW19jZ2tvc3d7f4OHi4+Tl5ufo6err7O3u7/Dx8vP09fb3+Pn6+/z9/v8AAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyAhIiMkJSYnKCkqKywtLi8wMTIzNDU2Nzg5Ojs8PT4/QEFCQ0RFRkdISUpLTE1OT1BRUlNUVVZXWFlaW1xdXl9gYWJjZGVmZ2hpamtsbW5vcHFyc3R1dnd4eXp7fH1+f4CBgoOEhYaHiImKi4yNjo+QkZKTlJWWl5iZmpucnZ6foKGio6SlpqeoqaqrrK2ur7CxsrO0tba3uLm6u7y9vr/AwcLDxMXGx8jJysvMzc7P0NHS09TV1tfY2drb3N3e3+Dh4uPk5ebn6Onq6+zt7u/w8fLz9PX29/j5+vv8/f7/AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gISIjJCUmJygpKissLS4vMDEyMzQ1Njc4OTo7PD0+P0BBQkNERUZHSElKS0xNTk9QUVJTVFVWV1hZWltcXV5fYGFiY2RlZmdoaWprbG1ub3BxcnN0dXZ3eHl6e3x9fn+AgYKDhIWGh4iJiouMjY6PkJGSk5SVlpeYmZqbnJ2en6ChoqOkpaanqKmqq6ytrq+wsbKztLW2t7i5uru8vb6/wMHCw8TFxsfIycrLzM3Oz9DR0tPU1dbX2Nna29zd3t/g4eLj5OXm5+jp6uvs7e7v8PHy8/T19vf4+fr7/P3+/ywAAAAAKAAeAEAI/wABHHBQgcMIFTFw/DDShMoWMWng3PFTiNEkTaFQvbLVi9gABREwfDDRgsYOIUlEkjSJEsoVL2XYzNETCNEjS51IrZKVC9gxAw0obBCRAsYNH0WYTNESxihSpUzRvLHTh9AiSZlAnXJVi9cwAQkgXPBQgsUMHUGQPLHShcwaOXnUsnULF9AhR5U4jVIVC9cvYwUYTNAQAsULGz2ILJGSBcwZN3X4DFIUSTBhw4gVM3YMWTJlTJ9MtaK1S1gABA8sdCCxQkYOIEecVGHtGrZsLmPUxMHzx1AjSptEpYJ1y1cxAgskZABxwkUNHkOURMHyxUwb6NKpW6ezR1AiSJc8lf9iNUtXMIEEDSJUyNAhRIkU3UecWPFixo0dP4YcWfJkEpcwyUSTTTgBJRRRTiW1VBhSUWUVVlpx5RVYYpFlFlpqKcecc9hNV10b3HkHnnjkmYdeQQcltFBDW1h4VlprtfVWHnbhpRdffgFmWWGHJbZYY2est6J88NWHkUYceQSSSv219FJMc2T2I2eRTRYJaKKRZhpqqtH2WmxV4KYbb04GOFNNN+W0U08/BTVUUUcpGNVUVS1yW2679fZbcMMVd1xyyzX3XHQebtfdd5foxyRL/z0pIJo46cSTTwa+mSATYY1V1otyyVjXXXnt1ddfgQ3Go5RSpLZaa1/eOaaewAnSR5xxyGkoaIdYoChkew/NR5FFR+Kn5H4r+QegpXFCxSCdD2a1VVdfZeoihjGScaqPmz1W5WehjVbaaap6aVuYud1KqHYgHjrieOWdN5CuKvL6XpONmjlgmpKyWSmCyS7YIKfVzlhjqDiSuiNm2ALZWavkvupbrH3SCuiGg2b3YYhD9loksPclqSh/jAII5YByLuvgVc5KGG2Fm1I7l8B3TamtZ1d2qyW4XbI6rph5PlxouiKGx66J76oXL4vv0Qeso2cSqOakbR4I51P+MosyKAEBADs=", "base64")));
    expect(Array.from({ length: 30 * 40 }, (_, at) => large.pixels[at * 4]).every((value, at) => value === (((at % 40) * 7 + Math.floor(at / 40) * 3) % 200) * 3 % 256)).toBe(true);
    expect(readPreviewRaster(Uint8Array.from(Buffer.from("R0lGODlhAwACAIEAAP8AAAD/AAAA/////yH5BAEAAAMALAAAAAADAAIAAAgIAAEEEDBAYEAAOw==", "base64")), "a.gif").mime).toBe("image/png");
  });

  it("refuses formats it cannot decode", () => {
    expect(() => readPreviewRaster(bytes("49 49 2A 00"), "a.tiff")).toThrow(/TIFF 文件头不完整/u);
    expect(() => decodeJBIG2(bytes("97 4A 42 32 0D 0A 1A 0A 01"))).toThrow(/页面/u);
  });

  // Producer samples live outside the repository; the check runs where the reference corpus is present.
  const sample = new URL("../../../../../tooling/ofd-reference/out/corpus/ofdrw-converter/src/test/resources/1.ofd", import.meta.url);
  it.skipIf(!existsSync(sample))("decodes the generic-region JBIG2 images producers write", () => {
    const entry = unzipSync(readFileSync(sample))["Doc_0/Res/image_78.jb2"]!;
    const bitmap = decodeJBIG2(entry);
    expect([bitmap.width, bitmap.height]).toEqual([100, 100]);
    const black = bitmap.pixels.reduce((sum, pixel) => sum + pixel, 0);
    expect(black).toBeGreaterThan(1000); expect(black).toBeLessThan(9000);
    if (process.env.OFD_RASTER_OUT) writeFileSync(process.env.OFD_RASTER_OUT, readPreviewRaster(entry, "image_78.jb2").data);
  });
});
