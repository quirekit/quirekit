import { checkPngStream } from "./stream";

/**
 * Checks one bounded PNG image zlib stream with at most one row of palette state.
 * @param chunks - Consecutive IDAT chunks already checked for framing and integrity.
 * @param length - Combined length of their payloads.
 * @param stride - Decoded row bytes including the filter byte.
 * @param height - Number of rows.
 * @param indexed - Optional validator for images with a reduced palette.
 * @returns Whether zlib framing, row length, filter bytes and checksum are valid.
 */
export function hasPngScanlines(chunks: Uint8Array, length: number, stride: number, height: number, indexed?: (byte: number) => boolean): boolean {
  if (length < 8) return false;
  const stream = new Uint8Array(length);
  const chunkView = new DataView(chunks.buffer, chunks.byteOffset, chunks.byteLength);
  // Concatenate only payload bytes. Chunk boundaries can split the zlib header or its checksum.
  let written = 0;
  for (let offset = 0; offset < chunks.length;) {
    const size = chunkView.getUint32(offset);
    stream.set(chunks.subarray(offset + 8, offset + 8 + size), written);
    written += size;
    offset += 12 + size;
  }
  const expected = stride * height;
  const lengthRead = checkPngStream(stream, expected, (value, offset) => {
    if (offset % stride === 0 && value > 4) throw new Error("Invalid PNG scanline filter.");
    if (indexed && !indexed(value)) throw new Error("PNG pixel outside PLTE.");
  });
  return lengthRead === expected;
}
