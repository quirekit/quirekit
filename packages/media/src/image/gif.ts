import type { QuireMediaIntrinsicSize } from "../asset";

/**
 * Reads the logical screen size from a GIF87a or GIF89a header without decoding frames.
 * @param bytes - Candidate image bytes.
 * @returns Positive intrinsic dimensions, or undefined for an invalid header.
 */
export function readQuireGifIntrinsicSize(bytes: Uint8Array): QuireMediaIntrinsicSize | undefined {
  if (bytes.length < 13 || !/^GIF8[79]a$/u.test(String.fromCharCode(...bytes.subarray(0, 6)))) {
    return undefined;
  }
  const width = bytes[6]! + 256 * bytes[7]!;
  const height = bytes[8]! + 256 * bytes[9]!;
  return width > 0 && height > 0 ? { width, height } : undefined;
}
