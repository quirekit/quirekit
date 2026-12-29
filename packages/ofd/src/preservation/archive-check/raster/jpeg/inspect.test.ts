import { Buffer } from "node:buffer";
import { describe, expect, it } from "vitest";
import { readOFDScene } from "../../../../scene";
import { archiveRasterFixture, rasterItems } from "../test-support/fixture";
import { archiveAppearanceBytes, convertOFDArchiveRasters, normalizeOFDArchiveStructure } from "../../../index";

// libjpeg-turbo cjpeg -optimize, with -restart 2B on the 17×9 PGM and
// 4:2:0 subsampling or -progressive on the 17×9 PPM.
const gray = Buffer.from(
  "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAAJABEBAREA"
  + "/8QAFgABAQEAAAAAAAAAAAAAAAAABQMG/8QALRAAAQMCAwIPAAAAAAAAAAAAAQIEBQMRAAYiEjIVITEzN0FGZnWEkaWzw+T/3QAEAAL/2gAIAQEAAD8AOhcpRcLBGXl9DdFglKU3XVWeR"
  + "CB1qNj6EkgAkOB04LOo5aNGMFGbtN28SKjhRBKtIOnaUhPNhKzvWJ4rf//QU4V74exfnwdnDsd5r6cf/9GOZekOH8KpfLVxvsf/2Q==", "base64");

const color = Buffer.from(
  "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRg"
  + "yIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAAJABEDASIAAhEBAxEB/8QAGAAAAgMAAAAAAAAAAAAAAAAAAAYDBQf/xAAsEA"
  + "AABAIEDwAAAAAAAAAAAAAAAQIDBREEBmGxEhYhIiMkMzVBQmNyg6Gy/8QAFgEBAQEAAAAAAAAAAAAAAAAAAwQF/8QAIhEAAAUCBwEAAAAAAAAAAAAAAAECAxEEgQUUFTFBQqLB/9oAD"
  + "AMBAAIRAxEAPwBZg1UdXa0fMXCwxeRqrpJZTQ0oPCWaXFymWaUpFbluDTBtg13lcYliG/KZ4/lIFVc6pk54TPhQlfxN5ihhPcyTbf5FwkYo9P0AaIAHqLwzs0sf/9k=", "base64");

const progressive = Buffer.from(
  "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRg"
  + "yIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wgARCAAJABEDASIAAhEBAxEB/8QAGAAAAgMAAAAAAAAAAAAAAAAAAAUCBAb/xAAWAQ"
  + "EBAQAAAAAAAAAAAAAAAAACAwT/2gAMAwEAAhADEAAAAVl5pMSRmiDm/8QAGxAAAgEFAAAAAAAAAAAAAAAAAAMEFCEiMTP/2gAIAQEAAQUCTExdHtSCdM7n/8QAGxEAAgEFAAAAAAAAA"
  + "AAAAAAAAAIhAQMEE0H/2gAIAQMBAT8BfJdLEdg21P/EABoRAAICAwAAAAAAAAAAAAAAAAECAAMUgcH/2gAIAQIBAT8BN7FNcMyHn//EABsQAAIBBQAAAAAAAAAAAAAAAAABgQIQEiEx"
  + "/9oACAEBAAY/Alowk4Iri3//xAAdEAABAwUBAAAAAAAAAAAAAAABABARIWFxgaHw/9oACAEBAAE/IdoUYgKmCw11LwWDf//aAAwDAQACAAMAAAAQI9//xAAaEQABBQEAAAAAAAAAAAA"
  + "AAAARARAxQYHB/9oACAEDAQE/EBq1MTwaz//EABcRAAMBAAAAAAAAAAAAAAAAAAEQEUH/2gAIAQIBAT8QJLlKv//EAB4QAAIBAwUAAAAAAAAAAAAAAAERACFhsRBBgaHw/9oACAEBAAE"
  + "/EOJNrGAILUWKEheuJ4U6/B1A/9k=", "base64");

/** @param bytes - Fixed fixture before edits. @param marker - Segment marker byte. @returns Offset of its marker prefix. */
function segmentOffset(bytes: Buffer, marker: number): number {
  const offset = bytes.indexOf(Uint8Array.of(255, marker));
  if (offset < 0) throw new Error("Fixture is missing the expected marker.");
  return offset;
}

/** @param marker - Metadata marker type. @param payload - Segment contents. @returns A length-delimited metadata segment. */
function metadata(marker: number, payload: Uint8Array): Buffer {
  const header = Buffer.from([255, marker, 0, 0]);
  header.writeUInt16BE(payload.length + 2, 2);
  return Buffer.concat([header, payload]);
}

/** @param data - The tested JPEG bytes. @returns The two archive checklist items. */
function evidence(data: Uint8Array) {
  return rasterItems(archiveRasterFixture(data, "JPEG"));
}

describe("GB/T 42133 JPEG archive evidence", () => {
  it("strips only delimited comments before a verified scan and leaves the encoded image intact", async () => {
    const comment = metadata(0xfe, Buffer.from([0xff, 0xd9, 0, 0xff, 0xda]));
    const raster = Buffer.concat([color.subarray(0, 20), comment, comment, color.subarray(20)]);
    const input = archiveRasterFixture(raster, "JPEG");
    const normalized = normalizeOFDArchiveStructure(input.bytes);
    const changes: { clause: string; path: string; message: string }[] = [];
    const result = await convertOFDArchiveRasters(normalized, changes);
    expect(changes).toMatchObject([{ clause: "6.2.6 f", path: input.imagePath }]);
    expect(new TextDecoder().decode(result!.get("Doc/Res.xml"))).toContain('Format="JPEG"');
    expect(result!.get("ArchiveRaster/Image-1.jpg")).toEqual(new Uint8Array(color));
    expect(normalized.entries.get(input.imagePath)).toEqual(new Uint8Array(raster));
    expect(archiveAppearanceBytes(raster)).toEqual(new Uint8Array(color));
    for (const unsafe of [raster.subarray(0, -1),
      Buffer.concat([color.subarray(0, 20), comment, metadata(0xe1, Buffer.from("Exif\0\0")), color.subarray(20)]),
      Buffer.concat([color, comment])]) expect(archiveAppearanceBytes(unsafe)).toBe(unsafe);
  });

  it.each([["greyscale with restart intervals", gray], ["colour with 4:2:0 sampling", color]])(
    "verifies libjpeg-turbo %s and preserves the original package and preview",
    (_, samples) => {
      const raster = new Uint8Array(samples);
      const fixture = archiveRasterFixture(raster, "JPEG");
      const { format, custom } = rasterItems(fixture);
      expect(format).toMatchObject({ status: "pass" });
      expect(custom).toMatchObject({ status: "pass" });
      expect(fixture.source.readEntry(fixture.imagePath)).toEqual(raster);
      expect(readOFDScene(fixture.source).pages[0]?.graphics[0]).toMatchObject({ kind: "image", mime: "image/jpeg", data: raster });
      expect(fixture.source.save()).toEqual(fixture.bytes);
    });

  it("accepts packed RGB thumbnail bytes in an exactly delimited JFIF segment", () => {
    const jfif = Buffer.from(color.subarray(6, 20));
    jfif[12] = 1;
    jfif[13] = 1;
    const thumb = Uint8Array.of(255, 217, 0);
    const withThumbnail = Buffer.concat([color.subarray(0, 2), metadata(0xe0, Buffer.concat([jfif, thumb])), color.subarray(20)]);
    expect(evidence(withThumbnail)).toMatchObject({ format: { status: "pass" }, custom: { status: "pass" } });
  });

  it.each([
    [0xfe, "A comment about the image", "COM"],
    [0xe1, "Exif\0\0unsupported", "Exif"],
    [0xe2, "ICC_PROFILE\0unsupported", "ICC"],
    [0xe0, "JFXX\0unsupported", "JFXX"],
    [0xef, "other application payload", "APP15"]
  ])("withholds the custom-data determination for %s metadata", (marker, payload, label) => {
    const raster = Buffer.concat([color.subarray(0, 20), metadata(marker, Buffer.from(payload)), color.subarray(20)]);
    const { format, custom } = evidence(raster);
    expect(format).toMatchObject({ status: "pass" });
    expect(custom).toMatchObject({ status: "unverified", locations: [expect.stringContaining(label)] });
  });

  it("withholds the custom-data result when the JFIF thumbnail extends beyond its APP0 payload", () => {
    const raster = Buffer.from(color);
    raster[18] = 1;
    raster[19] = 1;
    expect(evidence(raster)).toMatchObject({
      format: { status: "pass" },
      custom: { status: "unverified", locations: [expect.stringContaining("JFIF")] }
    });
  });

  it("rejects structural, table, entropy and restart mismatches inside real JPEGs", () => {
    const badLength = Buffer.from(color), badTable = Buffer.from(color), noTable = Buffer.from(gray), badRestart = Buffer.from(gray);
    badLength.writeUInt16BE(0xffff, 4);
    const huffman = segmentOffset(color, 0xc4);
    badTable[huffman + 5] = 2;
    badTable[huffman + 6] = 0;
    noTable[segmentOffset(gray, 0xda) + 6] = 0x11;
    badRestart[segmentOffset(gray, 0xd0) + 1] = 0xd1;
    const sos = segmentOffset(color, 0xda);
    const scanStart = sos + 2 + color.readUInt16BE(sos + 2);
    const missingEntropy = Buffer.concat([color.subarray(0, scanStart), Uint8Array.of(0), color.subarray(-2)]);
    const trailingEntropy = Buffer.concat([color.subarray(0, -2), Uint8Array.of(7), color.subarray(-2)]);
    for (const raster of [badLength, badTable, noTable, badRestart, missingEntropy, trailingEntropy, color.subarray(0, -1),
      Buffer.concat([color, Uint8Array.of(1, 2)])]) {
      expect(evidence(raster)).toMatchObject({ format: { status: "unverified" }, custom: { status: "unverified" } });
    }
  });

  it("keeps real progressive JPEGs unverified in the baseline inspection", () => {
    expect(evidence(progressive)).toMatchObject({ format: { status: "unverified" }, custom: { status: "unverified" } });
  });
});
