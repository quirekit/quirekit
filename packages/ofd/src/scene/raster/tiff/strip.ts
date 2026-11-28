import { unzlibSync } from "fflate";
import { OFDSourceError } from "../../../preservation/error";
import { decodeTIFFHuffman } from "./huffman";
import { decodeTIFFLZW } from "./lzw";
import type { TIFFLayout } from "./types";

/**
 * @param data - Bytes of a single strip.
 * @param layout - Validated sample and compression parameters.
 * @param rows - Scanlines in the strip.
 * @param stride - Row bytes after decompression.
 * @returns Exactly the declared uncompressed scanlines.
 */
export function decodeTIFFStrip(data: Uint8Array, layout: TIFFLayout, rows: number, stride: number): Uint8Array {
  const size = rows * stride;
  switch (layout.compression) {
    case 1:
      if (data.length !== size) throw new OFDSourceError("TIFF 未压缩条带长度无效。");
      return data;
    case 2:
      return decodeTIFFHuffman(data, layout.width, rows, layout.reverseBits);
    case 5:
      return decodeTIFFLZW(data, size);
    case 8:
    case 32946:
      return decodeDeflate(data, size);
    case 32773:
      return decodePackBits(data, rows, stride);
    default:
      throw new OFDSourceError("暂不支持该 TIFF 压缩方式。");
  }
}

/** @param data - PackBits strip. @param rows - Scanline count. @param stride - Bytes per row. @returns The expanded strip. */
function decodePackBits(data: Uint8Array, rows: number, stride: number): Uint8Array {
  const output = new Uint8Array(rows * stride);
  let source = 0, target = 0;
  // TIFF PackBits encodes each scanline independently even when the strip stores several rows.
  for (let row = 1; row <= rows; row++) {
    const end = row * stride;
    while (target < end) {
      if (source >= data.length) throw new OFDSourceError("TIFF PackBits 条带数据不完整。");
      const code = data[source++]!;
      if (code === 128) continue;
      const literal = code < 128;
      const count = literal ? code + 1 : 257 - code;
      if (target + count > end) throw new OFDSourceError("TIFF PackBits 超出行边界。");
      const length = literal ? count : 1;
      if (source + length > data.length) throw new OFDSourceError("TIFF PackBits 条带数据不完整。");
      if (literal) output.set(data.subarray(source, source + count), target);
      else output.fill(data[source]!, target, target + count);
      source += length;
      target += count;
    }
  }
  while (source < data.length && data[source] === 128) source++;
  if (source !== data.length) throw new OFDSourceError("TIFF PackBits 含多余的条带数据。");
  return output;
}

/** @param data - Zlib-wrapped strip. @param size - Exact decoded length. @returns The verified strip. */
function decodeDeflate(data: Uint8Array, size: number): Uint8Array {
  if (data.length < 6) throw new OFDSourceError("TIFF Deflate 条带数据不完整。");
  let output: Uint8Array;
  try {
    // Bound inflation and allocate a sentinel byte to detect output beyond the declared strip.
    output = unzlibSync(data, { out: new Uint8Array(size + 1) });
  } catch {
    throw new OFDSourceError("TIFF Deflate 条带数据无效。");
  }
  if (output.length !== size) throw new OFDSourceError("TIFF Deflate 条带长度无效。");
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const expected = view.getUint32(data.length - 4);
  let low = 1, high = 0;
  for (const byte of output) {
    low = (low + byte) % 65_521;
    high = (high + low) % 65_521;
  }
  if (high * 65_536 + low !== expected) throw new OFDSourceError("TIFF Deflate 条带校验和无效。");
  return output;
}
