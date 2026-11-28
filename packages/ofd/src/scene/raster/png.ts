import { zlibSync } from "fflate";
import type { JBIG2Bitmap, OFDRGBABitmap } from "./types";

/** CRC-32 table of PNG chunks. */
const crcTable = Uint32Array.from({ length: 256 }, (_, index) => {
  let value = index;
  for (let bit = 0; bit < 8; bit++) {
    value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  }
  return value >>> 0;
});

/** @param bytes - Chunk type and data. @returns Their CRC-32. */
export function pngChunkCrc(bytes: Uint8Array): number {
  let value = 0xffffffff;
  for (const byte of bytes) {
    value = crcTable[(value ^ byte) & 0xff]! ^ (value >>> 8);
  }
  return (value ^ 0xffffffff) >>> 0;
}

/**
 * @param type - Four-letter chunk type.
 * @param data - Chunk data.
 * @returns The chunk with length and CRC.
 */
function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);

  for (let index = 0; index < 4; index++) {
    out[4 + index] = type.charCodeAt(index);
  }

  out.set(data, 8);
  view.setUint32(8 + data.length, pngChunkCrc(out.subarray(4, 8 + data.length)));
  return out;
}

/**
 * Encodes a bilevel bitmap as a 1-bit greyscale PNG, black where the bitmap is 1.
 * @param bitmap - Decoded bilevel image.
 * @returns PNG bytes.
 */
export function encodeBilevelPNG(bitmap: JBIG2Bitmap): Uint8Array {
  const stride = Math.ceil(bitmap.width / 8);
  const raw = new Uint8Array((stride + 1) * bitmap.height);

  for (let y = 0; y < bitmap.height; y++) {
    const row = y * (stride + 1) + 1;
    // Filter byte 0 starts each row; greyscale 1 is white, so set bits mark white pixels.
    for (let x = 0; x < bitmap.width; x++) {
      if (!bitmap.pixels[y * bitmap.width + x]) {
        raw[row + (x >> 3)]! |= 0x80 >> (x & 7);
      }
    }
  }
  return png(bitmap.width, bitmap.height, 1, 0, raw);
}

/**
 * Encodes an RGBA bitmap as an 8-bit truecolour PNG with alpha.
 * @param bitmap - Decoded colour image.
 * @returns PNG bytes.
 */
export function encodeRGBAPNG(bitmap: OFDRGBABitmap): Uint8Array {
  const stride = bitmap.width * 4;
  const raw = new Uint8Array((stride + 1) * bitmap.height);

  for (let y = 0; y < bitmap.height; y++) {
    raw.set(bitmap.pixels.subarray(y * stride, (y + 1) * stride), y * (stride + 1) + 1);
  }
  return png(bitmap.width, bitmap.height, 8, 6, raw);
}

/**
 * @param width - Width.
 * @param height - Height.
 * @param depth - Bit depth.
 * @param colour - PNG colour type.
 * @param raw - Filtered scanlines.
 * @returns The PNG file.
 */
function png(
  width: number,
  height: number,
  depth: number,
  colour: number,
  raw: Uint8Array
): Uint8Array {
  const header = new Uint8Array(13);
  const view = new DataView(header.buffer);
  view.setUint32(0, width);
  view.setUint32(4, height);
  header[8] = depth;
  header[9] = colour;
  const parts = [
    new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", zlibSync(raw)),
    chunk("IEND", new Uint8Array())
  ];
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let offset = 0;

  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}
