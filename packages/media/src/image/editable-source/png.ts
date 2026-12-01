import { strToU8 } from "fflate";

/** Eight-byte PNG file signature. */
export const pngSignature = [137, 80, 78, 71, 13, 10, 26, 10];

/** One PNG chunk located in a byte array. */
export interface PngChunk {
  /** Four-letter chunk type. */
  readonly type: string;
  /** Offset of the length field. */
  readonly start: number;
  /** Offset one past the CRC field. */
  readonly end: number;
  /** Chunk data. */
  readonly data: Uint8Array;
}

/**
 * Splits PNG bytes into chunks.
 *
 * @param png - Candidate PNG bytes.
 * @returns Chunks in file order, or undefined when the bytes are not a well-formed PNG.
 */
export function readPngChunks(png: Uint8Array): readonly PngChunk[] | undefined {
  if (png.length < 8 || pngSignature.some((byte, index) => png[index] !== byte)) return undefined;
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
  const chunks: PngChunk[] = [];
  let offset = 8;
  while (offset + 12 <= png.length) {
    const length = view.getUint32(offset);
    const end = offset + 12 + length;
    if (end > png.length) return undefined;
    const type = String.fromCharCode(...png.subarray(offset + 4, offset + 8));
    chunks.push({ type, start: offset, end, data: png.subarray(offset + 8, offset + 8 + length) });
    offset = end;
    if (type === "IEND") break;
  }
  return chunks.at(-1)?.type === "IEND" ? chunks : undefined;
}

/**
 * Encodes one PNG chunk with its length and CRC.
 *
 * @param type - Four-letter chunk type.
 * @param data - Chunk data.
 * @returns Encoded chunk bytes.
 */
export function encodePngChunk(type: string, data: Uint8Array): Uint8Array {
  const typeBytes = strToU8(type);
  const chunk = new Uint8Array(12 + data.length);
  const view = new DataView(chunk.buffer);
  view.setUint32(0, data.length);
  chunk.set(typeBytes, 4);
  chunk.set(data, 8);
  view.setUint32(8 + data.length, crc32(concatBytes([typeBytes, data])));
  return chunk;
}

/** CRC-32 lookup table for PNG chunk checksums. */
const crcTable = Array.from({ length: 256 }, (_, index) => {
  let value = index;
  for (let bit = 0; bit < 8; bit += 1) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  return value >>> 0;
});

/**
 * @param bytes - Chunk type and data.
 * @returns PNG CRC-32 checksum.
 */
function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = crcTable[(crc ^ byte) & 0xff]! ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

/**
 * @param parts - Byte arrays to join.
 * @returns One contiguous byte array.
 */
export function concatBytes(parts: readonly Uint8Array[]): Uint8Array {
  const result = new Uint8Array(parts.reduce((total, part) => total + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    result.set(part, offset);
    offset += part.length;
  }
  return result;
}
