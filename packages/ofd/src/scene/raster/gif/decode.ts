import { OFDSourceError } from "../../../preservation/error";
import type { OFDRGBABitmap } from "../types";

/**
 * Decodes the first frame of a GIF, the still image an OFD page shows.
 * @param data - GIF bytes.
 * @returns The frame on the logical screen as RGBA, transparent where the frame leaves pixels unset.
 */
export function decodeGIF(data: Uint8Array): OFDRGBABitmap {
  if (!/^GIF8[79]a$/u.test(String.fromCharCode(...data.subarray(0, 6)))) {
    throw new OFDSourceError("GIF 图像无效。");
  }

  const word = (at: number) => data[at]! | (data[at + 1]! << 8);
  const width = word(6);
  const height = word(8);
  const flags = data[10]!;

  if (!(width > 0 && height > 0 && width * height <= 64_000_000)) {
    throw new OFDSourceError("GIF 图像尺寸无效。");
  }

  let position = 13;
  let global: Uint8Array | undefined;
  let transparent = -1;

  if (flags & 0x80) {
    const size = 3 * 2 ** ((flags & 7) + 1);
    global = data.subarray(position, position + size);
    position += size;
  }
  while (position < data.length) {
    const block = data[position++];
    if (block === 0x21) {
      // Extensions: only the graphic control extension matters, for the transparent index.
      const label = data[position++];
      if (label === 0xf9 && data[position] === 4) {
        transparent = data[position + 1]! & 1 ? data[position + 4]! : -1;
      }
      while (position < data.length && data[position]) {
        position += data[position]! + 1;
      }

      position++;
    } else if (block === 0x2c) {
      const left = word(position);
      const top = word(position + 2);
      const frameWidth = word(position + 4);
      const frameHeight = word(position + 6);
      const frameFlags = data[position + 8]!;
      position += 9;
      let palette = global;

      if (frameFlags & 0x80) {
        const size = 3 * 2 ** ((frameFlags & 7) + 1);
        palette = data.subarray(position, position + size);
        position += size;
      }
      if (!palette) {
        throw new OFDSourceError("GIF 图像缺少调色板。");
      }

      const minimum = data[position++]!;
      const chunks: Uint8Array[] = [];

      while (position < data.length && data[position]) {
        chunks.push(data.subarray(position + 1, position + 1 + data[position]!));
        position += data[position]! + 1;
      }

      const indices = decompress(concat(chunks), minimum, frameWidth * frameHeight);
      const rows =
        frameFlags & 0x40
          ? interlacedRows(frameHeight)
          : Array.from({ length: frameHeight }, (_, row) => row);
      const pixels = new Uint8Array(width * height * 4);
      rows.forEach((row, line) => {
        for (let column = 0; column < frameWidth; column++) {
          const x = left + column;
          const y = top + row;
          const index = indices[line * frameWidth + column]!;

          if (x >= width || y >= height || index === transparent) {
            continue;
          }

          const at = (y * width + x) * 4;
          pixels[at] = palette![index * 3]!;
          pixels[at + 1] = palette![index * 3 + 1]!;
          pixels[at + 2] = palette![index * 3 + 2]!;
          pixels[at + 3] = 255;
        }
      });
      return { width, height, pixels };
    } else {
      break;
    }
  }

  throw new OFDSourceError("GIF 图像没有画面。");
}

/**
 * @param chunks - Data sub-blocks.
 * @returns Their bytes joined.
 */
function concat(chunks: readonly Uint8Array[]): Uint8Array {
  const out = new Uint8Array(chunks.reduce((sum, chunk) => sum + chunk.length, 0));
  let offset = 0;

  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}

/**
 * @param height - Frame height.
 * @returns Frame rows in the order an interlaced GIF stores them.
 */
function interlacedRows(height: number): number[] {
  const rows: number[] = [];
  for (const [start, step] of [
    [0, 8],
    [4, 8],
    [2, 4],
    [1, 2]
  ] as const) {
    for (let row = start; row < height; row += step) {
      rows.push(row);
    }
  }
  return rows;
}

/**
 * Expands GIF variable-length LZW data.
 * @param data - Joined image data.
 * @param minimum - Minimum code size.
 * @param count - Pixels expected.
 * @returns Colour indices; pixels the data does not reach stay 0.
 */
function decompress(data: Uint8Array, minimum: number, count: number): Uint8Array {
  if (minimum < 2 || minimum > 11) {
    throw new OFDSourceError("GIF 图像数据无效。");
  }

  const clear = 1 << minimum;
  const end = clear + 1;
  const out = new Uint8Array(count);
  const prefix = new Int32Array(4096);
  const suffix = new Uint8Array(4096);
  const first = new Uint8Array(4096);
  const stack = new Uint8Array(4097);

  for (let code = 0; code < clear; code++) {
    prefix[code] = -1;
    suffix[code] = code;
    first[code] = code;
  }

  let size = minimum + 1;
  let next = end + 1;
  let previous = -1;
  let written = 0;
  let bits = 0;
  let buffer = 0;

  for (let byte = 0; byte < data.length && written < count; ) {
    while (bits < size && byte < data.length) {
      buffer |= data[byte++]! << bits;
      bits += 8;
    }
    if (bits < size) {
      break;
    }

    const code = buffer & ((1 << size) - 1);
    buffer >>>= size;
    bits -= size;

    if (code === clear) {
      size = minimum + 1;
      next = end + 1;
      previous = -1;
      continue;
    }
    if (code === end) {
      break;
    }
    // A code not yet in the table is the previous string plus its own first byte.
    let current = code < next ? code : previous;
    let depth = 0;

    if (code >= next) {
      if (previous < 0) {
        break;
      }
      stack[depth++] = first[previous]!;
    }
    if (current < 0) {
      break;
    }
    while (current >= clear) {
      stack[depth++] = suffix[current]!;
      current = prefix[current]!;
    }

    stack[depth++] = current;
    const head = current;

    while (depth && written < count) {
      out[written++] = stack[--depth]!;
    }
    if (previous >= 0 && next < 4096) {
      prefix[next] = previous;
      suffix[next] = head;
      first[next] = first[previous]!;
      next++;
    }
    if (next === 1 << size && size < 12) {
      size++;
    }

    previous = code;
  }
  return out;
}
