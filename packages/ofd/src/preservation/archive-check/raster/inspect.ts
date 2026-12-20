import { inspectArchiveJpeg } from "./jpeg/inspect";
import { inspectArchivePng } from "./png/inspect";
import type { ArchiveRasterEvidence, ArchiveRasterFinding } from "./types";

/** Evidence shared across repeated resource declarations that resolve to the same immutable bytes. */
const rasterEvidence = new WeakMap<Uint8Array, ArchiveRasterEvidence>();

/** @param data - Image resource bytes, absent when the reference could not be resolved. @returns Located-rule evidence. */
export function inspectArchiveRaster(data: Uint8Array | undefined): ArchiveRasterEvidence {
  if (!data) return unverifiedRaster("栅格图像资源缺失。");
  const cached = rasterEvidence.get(data);
  if (cached) return cached;
  const evidence = inspectRasterBytes(data);
  rasterEvidence.set(data, evidence);
  return evidence;
}

/** @param data - Original image bytes. @returns The results of checking the identified container. */
function inspectRasterBytes(data: Uint8Array): ArchiveRasterEvidence {
  const known = rasterSignature(data);
  if (known === "PNG" || known === "JPEG") {
    const evidence = known === "PNG" ? inspectArchivePng(data) : inspectArchiveJpeg(data);
    return typeof evidence === "string" ? unverifiedRaster(evidence) : evidence;
  }
  if (known === "GIF" || known === "WebP") return {
    format: { status: "fail", note: `${known} 不在归档栅格格式范围内。` },
    customData: { status: "unverified", note: `${known} 需转换并重新检查内容。` }
  };
  return unverifiedRaster(known ? `${known} 容器结构和扩展数据尚未验证。` : "无法确认栅格图像的实际格式。");
}

/** @param data - Original image bytes. @returns A recognized signature, independent of the package filename. */
export function rasterSignature(data: Uint8Array): string | undefined {
  if (startsWith(data, 0x89, 0x50, 0x4e, 0x47)) return "PNG";
  if (startsWith(data, 0xff, 0xd8)) return "JPEG";
  if (startsWith(data, 0x42, 0x4d)) return "BMP";
  if (startsWith(data, 0x49, 0x49, 0x2a, 0x00) || startsWith(data, 0x4d, 0x4d, 0x00, 0x2a)) return "TIFF";
  if (startsWith(data, 0x97, 0x4a, 0x42, 0x32, 0x0d, 0x0a, 0x1a, 0x0a)) return "JBIG2";
  if (startsWith(data, 0xff, 0x4f, 0xff, 0x51) || startsWith(data, 0, 0, 0, 12, 0x6a, 0x50, 0x20, 0x20, 0x0d, 0x0a, 0x87, 0x0a)) return "JPEG2000";
  if (startsWith(data, 0x47, 0x49, 0x46, 0x38, 0x37, 0x61) || startsWith(data, 0x47, 0x49, 0x46, 0x38, 0x39, 0x61)) return "GIF";
  if (startsWith(data, 0x52, 0x49, 0x46, 0x46) && startsWith(data.subarray(8), 0x57, 0x45, 0x42, 0x50)) return "WebP";
  return undefined;
}

/** @param data - Resource bytes. @param prefix - Expected signature bytes. @returns Whether the prefix matches. */
function startsWith(data: Uint8Array, ...prefix: number[]): boolean {
  return prefix.every((byte, index) => data[index] === byte);
}

/** @param note - Evidence that is still missing. @returns Undecided results for both rules. */
function unverifiedRaster(note: string): ArchiveRasterEvidence {
  const finding: ArchiveRasterFinding = { status: "unverified", note };
  return { format: finding, customData: finding };
}

/** @param data - Saved attachment bytes. @returns Checked dimensions for a lossless page placement, if supported. */
export function archiveImageDimensions(data: Uint8Array) {
  const evidence = inspectRasterBytes(data);
  if (evidence.format.status === "pass" && evidence.customData.status === "pass" && evidence.dimensions) {
    return { ...evidence.dimensions, format: rasterSignature(data)! };
  }
  return undefined;
}
