import { zlibSync } from "fflate";
import { describe, expect, it } from "vitest";
import { encodePngChunk } from "./png";
import { canResampleQuireMediaPng, embedQuireMediaEditableSource, extractQuireMediaEditableSource } from "./codec";

const editableSource = { format: "quirekit.flowchart", version: 1, data: { title: "流程", nodes: [1, 2, 3] } };

describe("editable source inside PNG renderings", () => {
  it("only permits plain PNGs to be resampled as static images", () => {
    const png = createPng();
    const animation = encodePngChunk("acTL", new Uint8Array([0, 0, 0, 2, 0, 0, 0, 0]));
    expect(canResampleQuireMediaPng(png)).toBe(true);
    expect(canResampleQuireMediaPng(png.slice(0, 16))).toBe(false);
    expect(canResampleQuireMediaPng(new Uint8Array([...png.slice(0, 33), ...animation, ...png.slice(33)]))).toBe(false);
    expect(canResampleQuireMediaPng(embedQuireMediaEditableSource(png, editableSource))).toBe(false);
  });

  it("round-trips the source and restores the original PNG bytes", () => {
    const png = createPng();
    const embedded = embedQuireMediaEditableSource(png, editableSource);

    expect(embedded.length).toBeGreaterThan(png.length);
    expect(chunkTypes(embedded)).toEqual(["IHDR", "iTXt", "IDAT", "IEND"]);
    const extracted = extractQuireMediaEditableSource(embedded);
    expect(extracted.editableSource).toEqual(editableSource);
    expect([...extracted.bytes]).toEqual([...png]);
    expect(chunkTypes(embedQuireMediaEditableSource(embedded, { ...editableSource, version: 2 })))
      .toEqual(["IHDR", "iTXt", "IDAT", "IEND"]);
  });

  it("leaves plain, malformed and non-PNG bytes unchanged", () => {
    const png = createPng();
    expect(extractQuireMediaEditableSource(png)).toEqual({ bytes: png });
    const jpeg = Uint8Array.of(0xff, 0xd8, 0xff, 0xd9);
    expect(embedQuireMediaEditableSource(jpeg, editableSource)).toBe(jpeg);
    const invalid = embedQuireMediaEditableSource(png, { ...editableSource, format: "Not Valid" } as never);
    expect(extractQuireMediaEditableSource(invalid).editableSource).toBeUndefined();
    expect(extractQuireMediaEditableSource(invalid).bytes).toBe(invalid);
  });
});

/** @returns A 2×1 RGB PNG without ancillary chunks. */
function createPng(): Uint8Array {
  const chunk = (type: string, data: Uint8Array) => {
    const bytes = new Uint8Array(12 + data.length), view = new DataView(bytes.buffer);
    view.setUint32(0, data.length);
    bytes.set([...type].map((character) => character.charCodeAt(0)), 4);
    bytes.set(data, 8);
    view.setUint32(8 + data.length, crc32(bytes.subarray(4, 8 + data.length)));
    return bytes;
  };
  const header = new Uint8Array(13), view = new DataView(header.buffer);
  view.setUint32(0, 2); view.setUint32(4, 1); header.set([8, 2, 0, 0, 0], 8);
  const parts = [Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10), chunk("IHDR", header),
    chunk("IDAT", zlibSync(Uint8Array.of(0, 255, 0, 0, 0, 0, 255))), chunk("IEND", new Uint8Array())];
  const result = new Uint8Array(parts.reduce((total, part) => total + part.length, 0));
  let offset = 0;
  for (const part of parts) { result.set(part, offset); offset += part.length; }
  return result;
}

/** @param bytes - PNG bytes. @returns Chunk types in order. */
function chunkTypes(bytes: Uint8Array): string[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), types: string[] = [];
  for (let offset = 8; offset < bytes.length; offset += 12 + view.getUint32(offset)) {
    types.push(String.fromCharCode(...bytes.subarray(offset + 4, offset + 8)));
  }
  return types;
}

/** @param bytes - Chunk type and data. @returns PNG CRC-32. */
function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
