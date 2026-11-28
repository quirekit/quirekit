import { OFDSourceError } from "../../../preservation/error";
import type { OFDRGBABitmap } from "../types";

/**
 * Decodes a bottom-up Windows RLE4 or RLE8 stream into top-down RGBA pixels.
 * @param scanlines - Compressed bytes within the validated bitmap data range.
 * @param width - Width in pixels.
 * @param height - Positive height in pixels.
 * @param depth - Number of bits in a palette index.
 * @param palette - Validated BGRX table from the information header.
 * @returns The decompressed bitmap.
 */
export function decodeBMPRLE(scanlines: Uint8Array, width: number, height: number, depth: 4 | 8, palette: Uint8Array): OFDRGBABitmap {
  // Use the same byte order for both word arrays so each copied colour yields RGBA bytes.
  const colors = new Uint32Array(palette.length / 4), bytes = new Uint8Array(colors.buffer);
  for (let offset = 0; offset < bytes.length; offset += 4) {
    bytes[offset] = palette[offset + 2]!;
    bytes[offset + 1] = palette[offset + 1]!;
    bytes[offset + 2] = palette[offset]!;
    bytes[offset + 3] = 255;
  }
  const words = new Uint32Array(width * height);
  words.fill(colors[0]!);

  const packed = depth === 4;
  let offset = 0, x = 0, y = 0;
  // Track deltas and end-of-line in file row order. Convert to scene row order only when writing a run.
  while (offset + 2 <= scanlines.length) {
    const count = scanlines[offset++]!, code = scanlines[offset++]!;
    if (count === 0 && code < 3) {
      if (code === 1) return { width, height, pixels: new Uint8Array(words.buffer) };
      if (code === 0) {
        if (y >= height) throw new OFDSourceError("BMP RLE 超出图像行边界。");
        x = 0;
        y++;
      } else {
        if (offset + 2 > scanlines.length) throw new OFDSourceError("BMP RLE 位移数据不完整。");
        x += scanlines[offset++]!;
        y += scanlines[offset++]!;
        if (x > width || y >= height) throw new OFDSourceError("BMP RLE 位移超出图像边界。");
      }
      continue;
    }

    const length = count || code;
    const literalBytes = count === 0 ? (packed ? Math.ceil(length / 2) : length) : 0;
    const recordEnd = offset + literalBytes + (literalBytes & 1);
    if (recordEnd > scanlines.length) throw new OFDSourceError("BMP RLE 像素数据不完整。");
    if (y >= height || x + length > width) throw new OFDSourceError("BMP RLE 超出图像行边界。");

    const first = (height - 1 - y) * width + x;
    for (let pixel = 0; pixel < length; pixel++) {
      const value = literalBytes > 0 ? scanlines[offset + (packed ? pixel >> 1 : pixel)]! : code;
      const index = packed ? (pixel & 1 ? value & 0xf : value >>> 4) : value;
      if (index >= colors.length) throw new OFDSourceError("BMP 调色板索引超出范围。");
      words[first + pixel] = colors[index]!;
    }
    offset = recordEnd;
    x += length;
  }
  throw new OFDSourceError("BMP RLE 缺少图像结束标记。");
}
