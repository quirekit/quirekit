import { Inflate } from "fflate";

/** Small feeds let the checker reject unexpected expansion early. */
const feedSize = 1024;
const adlerModulus = 65_521;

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
  const cmf = stream[0]!, flags = stream[1]!;
  if ((cmf & 15) !== 8 || cmf >>> 4 > 7 || ((cmf * 256 + flags) % 31) !== 0 || (flags & 32) !== 0) return false;
  const end = length - 4, checksum = new DataView(stream.buffer).getUint32(end);
  if (scanlineChecksum(stream.subarray(2, end), stride, height, indexed) !== checksum) return false;
  // The inflater tolerates bytes after the final block. If a shorter stream also
  // verifies, some bytes in IDAT were ignored and are outside the evidence.
  return scanlineChecksum(stream.subarray(2, end - 1), stride, height) !== checksum;
}

/**
 * @param stream - Raw DEFLATE bytes from the zlib stream.
 * @param stride - Decoded row bytes including the filter.
 * @param height - Number of rows.
 * @param indexed - Optional validator run only on the complete stream.
 * @returns The checksum of the complete expected scanlines, if decodable.
 */
function scanlineChecksum(stream: Uint8Array, stride: number, height: number, indexed?: (byte: number) => boolean): number | undefined {
  const expected = stride * height;
  let bytesSeen = 0, nextFilter = 0, a = 1, b = 0;
  const inflater = new Inflate((output) => {
    if (bytesSeen + output.length > expected) throw new Error("Excess PNG scanline data.");
    for (let index = 0; index < output.length; index++) {
      const value = output[index]!;
      if (bytesSeen + index === nextFilter) {
        if (value > 4) throw new Error("Invalid PNG scanline filter.");
        nextFilter += stride;
      }
      if (indexed && !indexed(value)) throw new Error("PNG pixel outside PLTE.");
      a += value;
      if (a >= adlerModulus) a -= adlerModulus;
      b += a;
      if (b >= adlerModulus) b -= adlerModulus;
    }
    bytesSeen += output.length;
  });
  try {
    // Bound decompression work even when a short IHDR claims far fewer rows than the compressed stream.
    for (let start = 0; start < stream.length; start += feedSize) {
      const limit = Math.min(start + feedSize, stream.length);
      inflater.push(stream.subarray(start, limit), limit === stream.length);
    }
  } catch {
    return undefined;
  }
  return bytesSeen === expected ? b * 65_536 + a : undefined;
}
