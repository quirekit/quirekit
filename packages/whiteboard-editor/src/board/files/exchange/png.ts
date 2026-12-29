import { strFromU8, strToU8 } from "fflate";
import { sceneMime, unpack } from "./metadata";

const key = sceneMime + "\0";
const table = Uint32Array.from({ length: 256 }, (_, i) => {
  for (let bit = 0; bit < 8; bit++) i = (i >>> 1) ^ (i & 1 ? 0xedb88320 : 0);
  return i;
});

/** @param bytes - Chunk type and data. @returns PNG CRC-32. */
function checksum(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = table[(crc ^ byte) & 255]! ^ (crc >>> 8);
  return ~crc >>> 0;
}

/** @param image - Rendered PNG. @param data - Byte-string metadata.
 * @returns Unmodified image chunks plus a scene before the terminator.
 */
export function editablePng(image: Blob, data: string): Blob {
  const bytes = strToU8("tEXt" + key + data, true);
  const chunk = new Uint8Array(bytes.length + 8);
  const view = new DataView(chunk.buffer);
  view.setUint32(0, bytes.length - 4);
  chunk.set(bytes, 4);
  view.setUint32(bytes.length + 4, checksum(bytes));
  return new Blob([image.slice(0, -12), chunk, image.slice(-12)], { type: "image/png" });
}

/** @param image - Bounded user-selected PNG. @returns Scene JSON, without inflating any pixels. */
export async function pngSource(image: Blob): Promise<string> {
  const data = new Uint8Array(await image.arrayBuffer());
  const view = new DataView(data.buffer);
  if (view.getUint32(0) !== 0x89504e47 || view.getUint32(4) !== 0x0d0a1a0a) throw new Error("signature");
  let payload: string | undefined;
  for (let offset = 8; offset + 12 <= data.length; ) {
    const end = offset + 8 + view.getUint32(offset);
    if (end + 4 > data.length) break;
    const type = view.getUint32(offset + 4);
    if (type === 0x49454e44 && payload) return unpack(payload);
    if (type === 0x74455874) {
      const text = strFromU8(data.subarray(offset + 8, end), true);
      if (text.startsWith(key)) {
        if (payload || checksum(data.subarray(offset + 4, end)) !== view.getUint32(end)) throw new Error("metadata");
        payload = text.slice(key.length);
      }
    }
    offset = end + 4;
  }
  throw new Error("metadata");
}
