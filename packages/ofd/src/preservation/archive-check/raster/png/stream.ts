import { Inflate } from "fflate";

/** Small feeds let the checker reject unexpected expansion early. */
const feedSize = 1024;
const adlerModulus = 65_521;

/**
 * Check one complete PNG zlib datastream. The consumer owns provisional state and
 * may use it only after this function has verified the checksum and exact extent.
 * @param stream - All bytes of this zlib stream, including the checksum.
 * @param limit - Maximum uncompressed size.
 * @param consume - Receives each byte once, in order.
 * @returns Verified byte count, or undefined for truncated, trailing or invalid data.
 */
export function checkPngStream(stream: Uint8Array, limit: number, consume: (byte: number, offset: number) => void): number | undefined {
  const length = stream.length;
  if (length < 8) return undefined;
  const cmf = stream[0]!, flags = stream[1]!;
  if ((cmf & 15) !== 8 || cmf >>> 4 > 7 || ((cmf * 256 + flags) % 31) !== 0 || (flags & 32) !== 0) return undefined;
  const end = length - 4, checksum = new DataView(stream.buffer, stream.byteOffset, length).getUint32(end);
  const count = decodedLength(stream.subarray(2, end), checksum, limit, consume);
  if (count === undefined) return undefined;
  // A tolerant inflater may ignore trailing input. If even one fewer byte succeeds,
  // the encoded stream includes bytes the decoder did not need.
  return decodedLength(stream.subarray(2, end - 1), checksum, limit) === undefined ? count : undefined;
}

/**
 * @param stream - Raw DEFLATE data.
 * @param checksum - Expected Adler-32 of the uncompressed payload.
 * @param limit - Output bound.
 * @param consume - Optional byte consumer, omitted on the trailing-data check.
 * @returns Number of bytes matching the checksum and output bound, if any.
 */
function decodedLength(stream: Uint8Array, checksum: number, limit: number,
  consume?: (byte: number, offset: number) => void): number | undefined {
  let bytesSeen = 0, a = 1, b = 0;
  const inflater = new Inflate((output) => {
    if (bytesSeen + output.length > limit) throw new Error("Excess PNG data.");
    for (let index = 0; index < output.length; index++) {
      const value = output[index]!;
      consume?.(value, bytesSeen + index);
      a += value;
      if (a >= adlerModulus) a -= adlerModulus;
      b += a;
      if (b >= adlerModulus) b -= adlerModulus;
    }
    bytesSeen += output.length;
  });
  try {
    // Bound expansion before accepting more input or exposing bytes to the caller.
    for (let start = 0; start < stream.length; start += feedSize) {
      const limit = Math.min(start + feedSize, stream.length);
      inflater.push(stream.subarray(start, limit), limit === stream.length);
    }
  } catch {
    return undefined;
  }
  return b * 65_536 + a === checksum ? bytesSeen : undefined;
}
