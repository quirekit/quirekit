import type { JpegMarker } from "./types";

/** @param data - JPEG bytes. @param offset - Expected marker prefix. @returns Marker including its fill bytes, if valid. */
export function readJpegMarker(data: Uint8Array, offset: number): JpegMarker | undefined {
  if (data[offset] !== 0xff) return undefined;
  do { offset++; } while (data[offset] === 0xff);
  const code = data[offset];
  return code ? { code, next: offset + 1 } : undefined;
}

/** @param data - Bytes known to contain the full field. @param offset - Field position. @returns A big-endian 16-bit integer. */
export function jpegUint16(data: Uint8Array, offset: number): number {
  return data[offset]! * 256 + data[offset + 1]!;
}
