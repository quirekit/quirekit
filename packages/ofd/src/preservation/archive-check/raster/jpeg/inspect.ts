import type { ArchiveRasterEvidence } from "../types";
import { readJpegFrame, readJpegScan } from "./frame";
import { jpegUint16, readJpegMarker } from "./markers";
import { hasJpegBaselineEntropy } from "./scan";
import { readJpegHuffmanTables, readJpegQuantizationTables } from "./tables";
import type { JpegFrame, JpegHuffmanTable } from "./types";

const byteLimit = 64 * 1024 * 1024;
const blockLimit = 4 * 1024 * 1024;

/**
 * Checks a self-contained baseline JPEG, including the image's complete entropy scan.
 * @param data - Original raster bytes.
 * @returns Format and extension evidence, or the reason the image could not be checked.
 */
export function inspectArchiveJpeg(data: Uint8Array): ArchiveRasterEvidence | string {
  const invalid = "JPEG 文件截断或段结构无效。";
  if (data.length > byteLimit) return "JPEG 文件超出归档预检的证据范围。";
  if (data[0] !== 0xff || data[1] !== 0xd8) return invalid;

  const huffman = new Map<number, JpegHuffmanTable>(), quantization = new Set<number>();
  let frame: JpegFrame | undefined, restartInterval = 0;
  let jfif = false, metadata: string | undefined;
  // Tables and markers specify the scan. Formats requiring a separate scan
  // or extra frames stay unverified before any image evidence is accepted.
  for (let offset = 2; offset < data.length;) {
    const marker = readJpegMarker(data, offset);
    if (!marker || marker.next + 2 > data.length) return invalid;
    const length = jpegUint16(data, marker.next), end = marker.next + length;
    if (length < 2 || end > data.length) return invalid;
    const payload = data.subarray(marker.next + 2, end);
    switch (marker.code) {
      case 0xc0: {
        if (frame) return invalid;
        frame = readJpegFrame(payload);
        if (!frame) return "JPEG 的帧参数损坏或超出基线预检支持范围。";
        break;
      }
      case 0xc2:
        return "渐进 JPEG 尚未验证。";
      case 0xc4:
        if (!readJpegHuffmanTables(payload, huffman)) return "JPEG 的 Huffman 表无效。";
        break;
      case 0xdb:
        if (!readJpegQuantizationTables(payload, quantization)) return "JPEG 的基线量化表无效。";
        break;
      case 0xdd:
        if (payload.length !== 2) return invalid;
        restartInterval = jpegUint16(payload, 0);
        break;
      case 0xda: {
        if (!frame) return invalid;
        const scan = readJpegScan(payload, frame, quantization, huffman);
        if (!scan) return "JPEG 的单扫描参数或嵌入表引用尚未通过核对。";
        if (scan.blockCount > blockLimit) return "JPEG 的编码块超出归档预检的证据范围。";
        if (!hasJpegBaselineEntropy(data, end, scan, restartInterval)) return "JPEG 的熵编码、重启或结束位置无效。";
        if (jfif && !frame.components.every((component, index) => component.id === index + 1)) metadata ??= "JFIF 分量标识";
        return {
          dimensions: { width: frame.width, height: frame.height },
          format: { status: "pass", note: "已核对基线 JPEG 的帧、表与完整扫描数据。" },
          customData: metadata ? { status: "unverified", note: `JPEG 含待核对的 ${metadata}。` }
            : { status: "pass", note: "JPEG 仅含已核对的标准图像结构。" }
        };
      }
      default:
        if (marker.code === 0xe0 && jpegIdentifier(payload, "JFIF\0")) {
          if (jfif || marker.next !== 4 || !isJfifPayload(payload)) metadata ??= "JFIF APP0 结构";
          jfif = true;
        } else if (marker.code === 0xfe || (marker.code >= 0xe0 && marker.code <= 0xef)) {
          metadata ??= jpegMetadataName(marker.code, payload);
        } else {
          return `JPEG 标记 FF${marker.code.toString(16).toUpperCase().padStart(2, "0")} 尚未验证。`;
        }
    }
    offset = end;
  }
  return invalid;
}

/** @param data - Claimed JFIF APP0 payload. @returns Whether all bytes are known JFIF fields and thumbnail pixels. */
function isJfifPayload(data: Uint8Array): boolean {
  if (data.length < 14 || data[5] !== 1 || data[6]! > 2 || data[7]! > 2
    || jpegUint16(data, 8) === 0 || jpegUint16(data, 10) === 0) return false;
  return data.length === 14 + 3 * data[12]! * data[13]!;
}

/** @param data - Application segment bytes. @param identifier - Expected ASCII header. @returns Whether it starts with that identifier. */
function jpegIdentifier(data: Uint8Array, identifier: string): boolean {
  for (let index = 0; index < identifier.length; index++) {
    if (data[index] !== identifier.charCodeAt(index)) return false;
  }
  return true;
}

/** @param code - COM or APPn marker. @param data - Valid-length segment payload. @returns Stable name without copying opaque content. */
function jpegMetadataName(code: number, data: Uint8Array): string {
  if (code === 0xfe) return "COM 注释";
  if (code === 0xe0 && jpegIdentifier(data, "JFXX\0")) return "JFXX 扩展";
  if (code === 0xe1 && jpegIdentifier(data, "Exif\0\0")) return "Exif 扩展";
  if (code === 0xe2 && jpegIdentifier(data, "ICC_PROFILE\0")) return "ICC 配置";
  return `APP${code - 0xe0} 应用段`;
}
