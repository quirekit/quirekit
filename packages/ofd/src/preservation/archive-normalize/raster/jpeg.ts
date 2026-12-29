import { inspectArchiveJpeg } from "../../archive-check/raster/jpeg/inspect";
import { jpegUint16, readJpegMarker } from "../../archive-check/raster/jpeg/markers";

/**
 * Copies only complete header segments before the single verified baseline scan. The
 * compressed scan is opaque, so a marker-like sequence in its bytes can never be removed.
 * @param data - Original JPEG.
 * @returns A verified comment-free image, or the untouched input for all other cases.
 */
export function withoutJpegComments(data: Uint8Array): Uint8Array {
  const before = inspectArchiveJpeg(data);
  if (typeof before === "string" || before.customData.status === "pass") return data;
  let result: Uint8Array | undefined;
  let from = 0, written = 0;
  for (let at = 2; at < data.length;) {
    const marker = readJpegMarker(data, at);
    if (!marker || marker.code === 0xda) break;
    const end = marker.next + jpegUint16(data, marker.next);
    if (marker.code === 0xfe) {
      result ??= new Uint8Array(data.length);
      result.set(data.subarray(from, at), written);
      written += at - from;
      from = end;
    }
    at = end;
  }
  if (!result) return data;
  result.set(data.subarray(from), written);
  const bytes = result.slice(0, written + data.length - from), after = inspectArchiveJpeg(bytes);
  // APP segments can describe orientation and color. Never strip those to force admission.
  return typeof after !== "string" && after.customData.status === "pass" ? bytes : data;
}
