import { Buffer } from "node:buffer";
import { crc32, deflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { readOFDScene } from "../../../scene";
import { displayProfile } from "./test-support/profile";
import { archiveRasterFixture, rasterItems } from "./test-support/fixture";

const imagePath = "Doc/Res/image.png";
const ihdr = Uint8Array.of(0, 0, 0, 2, 0, 0, 0, 1, 8, 2, 0, 0, 0);
const pixels = Uint8Array.of(0, 255, 0, 0, 0, 0, 255);

/** @param type - Four-letter PNG chunk type. @param data - Payload. @returns A chunk with CRC from Node's zlib. */
function chunk(type: string, data: Uint8Array): Uint8Array {
  const bytes = Buffer.alloc(12 + data.length);
  bytes.writeUInt32BE(data.length);
  bytes.write(type, 4, "ascii");
  bytes.set(data, 8);
  bytes.writeUInt32BE(crc32(bytes.subarray(4, 8 + data.length)), 8 + data.length);
  return bytes;
}

/**
 * Encodes a red and a blue pixel with an independent zlib implementation.
 * @param extras - Optional chunks inserted before the image data.
 * @param stream - Optional alternative to the valid default zlib stream.
 * @param header - Optional override for indexed images.
 * @returns Complete static PNG bytes with the zlib stream split across IDATs.
 */
function png(extras: readonly Uint8Array[] = [], stream: Uint8Array = deflateSync(pixels), header = ihdr): Uint8Array {
  return new Uint8Array(Buffer.concat([
    Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a),
    chunk("IHDR", header), ...extras, chunk("IDAT", stream.subarray(0, 1)),
    chunk("IDAT", stream.subarray(1)), chunk("IEND", new Uint8Array())
  ]));
}

/** @param raster - Package image evidence. @returns The two items for GB/T 42133-2022 6.2.6 e and f. */
function evidence(raster: Parameters<typeof archiveRasterFixture>[0]) {
  return rasterItems(archiveRasterFixture(raster));
}

describe("GB/T 42133 raster archive evidence", () => {
  it("passes both raster rules when the package declares no images", () => {
    const { format, custom } = evidence("none");
    expect(format).toMatchObject({ clause: "6.2.6 e", status: "pass" });
    expect(custom).toMatchObject({ clause: "6.2.6 f", level: "required", status: "pass" });
  });

  it("verifies a static PNG with known public colour information and preserves its source and preview bytes", () => {
    const raster = png([chunk("sRGB", Uint8Array.of(0))]);
    const { source, bytes } = archiveRasterFixture(raster);
    expect(source.inspectArchive().items).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: "raster-formats", status: "pass" }),
      expect.objectContaining({ id: "image-custom-data", status: "pass" })
    ]));
    expect(source.readEntry(imagePath)).toEqual(raster);
    expect(readOFDScene(source).pages[0]?.graphics[0]).toMatchObject({ kind: "image", mime: "image/png", data: raster });
    expect(source.save()).toEqual(bytes);
  });

  it("checks a short palette against reconstructed pixels for all five row filters", () => {
    const header = Uint8Array.of(0, 0, 0, 3, 0, 0, 0, 5, 8, 3, 0, 0, 0);
    const palette = [chunk("PLTE", Uint8Array.of(0, 0, 0, 255, 0, 0, 0, 0, 255))];
    // The final Paeth predictor selects the upper-left value (1). A residual of 2 would require a fourth colour.
    const rows = Uint8Array.of(0, 1, 2, 1, 1, 2, 255, 255, 2, 255, 255, 2, 3, 2, 0, 1, 4, 0, 255, 0);
    expect(evidence(png(palette, deflateSync(rows), header)).format?.status).toBe("pass");
    rows[rows.length - 1] = 2;
    expect(evidence(png(palette, deflateSync(rows), header)).format?.status).toBe("unverified");
  });

  it.each([
    { depth: 1, count: 1, valid: [0x1f], invalid: [0x20] },
    { depth: 2, count: 3, valid: [0x67], invalid: [0x6c] },
    { depth: 4, count: 3, valid: [0x12, 0x1f], invalid: [0x12, 0x30] }
  ])("checks $depth-bit palette indices without interpreting padding as pixels", ({ depth, count, valid, invalid }) => {
    const header = Uint8Array.of(0, 0, 0, 3, 0, 0, 0, 1, depth, 3, 0, 0, 0);
    const palette = [chunk("PLTE", new Uint8Array(count * 3))];
    expect(evidence(png(palette, deflateSync(Uint8Array.of(0, ...valid)), header)).format?.status).toBe("pass");
    expect(evidence(png(palette, deflateSync(Uint8Array.of(0, ...invalid)), header)).format?.status).toBe("unverified");
  });

  it("validates a complete public iCCP profile against the samples, including shared curves", () => {
    const profile = (gray: boolean) => chunk("iCCP", Buffer.concat([Buffer.from("Test RGB\0\0"), deflateSync(displayProfile(gray))]));
    expect(evidence(png([profile(false)])).custom?.status).toBe("pass");
    const header = Uint8Array.from(ihdr);
    header[9] = 0;
    expect(evidence(png([profile(true)], deflateSync(Uint8Array.of(0, 8, 9)), header)).custom?.status).toBe("pass");
    for (const extras of [[profile(true)], [profile(false), profile(false)], [profile(false), chunk("sRGB", Uint8Array.of(0))]]) {
      expect(evidence(png(extras)).custom?.status).not.toBe("pass");
    }
  });

  it("withholds evidence for hidden profile data, invalid names, zlib trailers and unknown ICC tags", () => {
    const test = (payload: Uint8Array, name = "Public\0\0") =>
      expect(evidence(png([chunk("iCCP", Buffer.concat([Buffer.from(name), payload]))])).custom?.status).not.toBe("pass");
    const stream = deflateSync(displayProfile());
    for (const bad of ["\0\0", " Public\0\0", "Bad  tag\0\0", "Public\0\u0001", "A".repeat(80) + "\0\0"]) test(stream, bad);
    test(Buffer.concat([stream.subarray(0, -4), Buffer.of(12), stream.subarray(-4)]));
    const damaged = Buffer.from(stream);
    damaged[damaged.length - 1] = damaged[damaged.length - 1]! ^ 1;
    test(damaged);
    for (const adjust of [
      (p: Buffer) => p.write("quIR", 132),
      (p: Buffer) => p.write("junk", p.readUInt32BE(136) + 4),
      (p: Buffer) => p.writeUInt32BE(p.readUInt32BE(136) + 4, 148),
      (p: Buffer) => p.writeUInt32BE(p.length + 4, 136),
      (p: Buffer) => p.writeUInt32BE(0xffffffff, 128),
      (p: Buffer) => p.writeUInt8(3, p.length - 1)
    ]) {
      const profile = displayProfile();
      adjust(profile);
      test(deflateSync(profile));
    }
  });

  it("fails the custom-data rule for verified private PNG chunks", () => {
    const { format, custom } = evidence(png([chunk("quIR", Uint8Array.of(1, 2, 3))]));
    expect(format).toMatchObject({ status: "pass" });
    expect(custom).toMatchObject({ status: "fail", locations: [expect.stringContaining(`${imagePath}：`)] });
    expect(custom?.locations[0]).toContain("quIR");
  });

  it("withholds the custom-data result for a public textual metadata chunk", () => {
    const { format, custom } = evidence(png([chunk("tEXt", new TextEncoder().encode("Title\0Document"))]));
    expect(format).toMatchObject({ status: "pass" });
    expect(custom).toMatchObject({ status: "unverified" });
    expect(custom?.locations[0]).toContain("tEXt");
  });

  it("withholds the result for APNG records without reporting its standardized chunk name as private", () => {
    const { format, custom } = evidence(png([chunk("acTL", Uint8Array.of(0, 0, 0, 1, 0, 0, 0, 0))]));
    expect(format).toMatchObject({ status: "unverified" });
    expect(custom).toMatchObject({ status: "unverified" });
    expect(custom?.locations[0]).toContain("acTL");
  });

  it("withholds both results for a missing resource, a damaged PNG or content with an unknown signature", () => {
    const brokenCrc = png();
    brokenCrc[brokenCrc.length - 1]! ^= 1;
    const zlib = deflateSync(pixels), wrongAdler = Buffer.from(zlib);
    wrongAdler[wrongAdler.length - 1]! ^= 1;
    const ignoredData = Buffer.concat([zlib.subarray(0, -4), Uint8Array.of(42), zlib.subarray(-4)]);
    for (const raster of ["missing", Uint8Array.of(0x89, 0x50, 0x4e, 0x47), png().subarray(0, -1), brokenCrc,
      png([], deflateSync(Uint8Array.of(0, 255))), png([], deflateSync(Uint8Array.of(5, 255, 0, 0, 0, 0, 255))),
      png([], wrongAdler), png([], ignoredData), Uint8Array.of(1, 2, 3)] as const) {
      const { format, custom } = evidence(raster);
      expect(format).toMatchObject({ status: "unverified" });
      expect(custom).toMatchObject({ status: "unverified" });
    }
  });

  it("reports a GIF outside the allowed format set and withholds evidence for a JPEG marker alone", () => {
    const gif = Buffer.from("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7", "base64");
    expect(evidence(gif).format).toMatchObject({ status: "fail" });
    expect(evidence(Uint8Array.of(0xff, 0xd8)).format).toMatchObject({ status: "unverified" });
    expect(evidence(Uint8Array.of(0xff, 0xd8)).custom).toMatchObject({ status: "unverified" });
  });

  it("accepts a standard RGB background only within the IHDR sample range", () => {
    expect(evidence(png([chunk("bKGD", Uint8Array.of(0, 230, 0, 250, 0, 255))])).custom?.status).toBe("pass");
    expect(evidence(png([chunk("bKGD", Uint8Array.of(1, 0, 0, 0, 0, 0))])).format?.status).toBe("unverified");
  });
});
