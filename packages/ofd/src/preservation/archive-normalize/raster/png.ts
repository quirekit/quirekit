import { inspectArchiveRaster, rasterSignature } from "../../archive-check/raster/inspect";
import { withoutJpegComments } from "./jpeg";

/**
 * Remove only ancillary text records. Never use a CRC or byte comparison of a rewritten
 * package as proof about the source signature. All original non-text chunks are retained.
 * @param data - Original image or signature appearance.
 * @returns The originally checked encoding, minus inert PNG text or JPEG comments if safely separable.
 */
export function archiveAppearanceBytes(data: Uint8Array): Uint8Array {
  const format = rasterSignature(data);
  if (format === "JPEG") return withoutJpegComments(data);
  if (format !== "PNG") return data;
  const evidence = inspectArchiveRaster(data);
  if (evidence.format.status !== "pass" || evidence.customData.status !== "unverified") return data;
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const result = new Uint8Array(data.length);
  result.set(data.subarray(0, 8));
  let written = 8;
  for (let at = 8; at < data.length;) {
    const end = at + 12 + view.getUint32(at);
    if (!["tEXt", "iTXt", "zTXt"].includes(String.fromCharCode(...data.subarray(at + 4, at + 8)))) {
      result.set(data.subarray(at, end), written);
      written += end - at;
    }
    at = end;
  }
  if (written === data.length) return data;
  const bytes = result.slice(0, written), checked = inspectArchiveRaster(bytes);
  return checked.format.status === "pass" && checked.customData.status === "pass" ? bytes : data;
}
