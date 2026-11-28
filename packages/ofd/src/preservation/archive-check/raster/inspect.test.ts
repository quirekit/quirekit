import { Buffer } from "node:buffer";
import { crc32, deflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { readOFDScene } from "../../../scene";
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
 * @returns Complete static PNG bytes with the zlib stream split across IDATs.
 */
function png(extras: readonly Uint8Array[] = [], stream: Uint8Array = deflateSync(pixels)): Uint8Array {
  return new Uint8Array(Buffer.concat([
    Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a),
    chunk("IHDR", ihdr), ...extras, chunk("IDAT", stream.subarray(0, 1)),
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
});
