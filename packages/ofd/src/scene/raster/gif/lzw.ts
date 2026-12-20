import { OFDSourceError } from "../../../preservation/error";

/**
 * Expands GIF variable-length LZW data.
 * @param data - Joined image data.
 * @param minimum - Minimum code size.
 * @param count - Pixels expected.
 * @returns Colour indices; pixels the data does not reach stay 0.
 */
export function decompress(data: Uint8Array, minimum: number, count: number): Uint8Array {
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
