import type { QuireMediaIntrinsicSize } from "../asset";
import { readQuireGifIntrinsicSize } from "./gif";

/**
 * Reads the raster header without decoding pixels or consulting the document's layout.
 * @param bytes - Original file, possibly a view into an archive.
 * @returns Source pixel dimensions for PNG, GIF or JPEG with a readable frame header.
 */
export function readQuireImageIntrinsicSize(bytes: Uint8Array): QuireMediaIntrinsicSize | undefined {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length >= 24 && view.getUint32(0) === 0x89504e47 && view.getUint32(4) === 0x0d0a1a0a
    && view.getUint32(8) === 13 && view.getUint32(12) === 0x49484452) {
    const width = view.getUint32(16), height = view.getUint32(20);
    return width && height && width <= 0x7fffffff && height <= 0x7fffffff ? {width, height} : undefined;
  }
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return readQuireGifIntrinsicSize(bytes);

  // JPEG metadata segments have variable sizes. Stop before entropy-coded data.
  for (let p = 2; p < bytes.length && bytes[p] === 0xff;) {
    while (bytes[p] === 0xff) p++;
    const marker = bytes[p++]!;
    if (marker === 0xd9 || marker === 0xda || p + 2 > bytes.length) return;
    if (marker === 1 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    const length = view.getUint16(p);
    if (length < 2 || p + length > bytes.length) return;
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4,0xc8,0xcc].includes(marker)) {
      if (length < 8) return;
      const width = view.getUint16(p + 5), height = view.getUint16(p + 3);
      return width && height ? {width, height} : undefined;
    }
    p += length;
  }
}
