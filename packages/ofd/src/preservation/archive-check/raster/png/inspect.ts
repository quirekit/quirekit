import { pngChunkCrc } from "../../../../scene/raster/png";
import type { ArchiveRasterEvidence } from "../types";
import { indexedPixelCheck } from "./palette";
import { checkedPngProfile } from "./profile";
import { hasPngScanlines } from "./scanlines";

const evidenceByteLimit = 64 * 1024 * 1024;
const pngSignature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
/** Channel count indexed by PNG colour type. */
const sampleCounts = [1, 0, 3, 1, 2, 0, 4];
/** Colour information must appear before both PLTE and IDAT. */
const colourChunks = new Set(["cHRM", "gAMA", "sRGB", "iCCP"]);
/** Chromaticities for the standard colour space, in PNG's 1/100000 units. */
const srgbChromaticities = [31270, 32900, 64000, 33000, 30000, 60000, 15000, 6000];
/** PNG 3 standardized these APNG names with the private bit set, for web compatibility. */
const animationChunks = new Set(["acTL", "fcTL", "fdAT"]);

/**
 * Reads static PNG structure. A recognizable prefix alone is insufficient archival evidence.
 * @param data - Original raster bytes.
 * @returns Raster findings, or the reason both requirements remain unverified.
 */
export function inspectArchivePng(data: Uint8Array): ArchiveRasterEvidence | string {
  const broken = "PNG 文件截断、块结构或校验值无效。";
  if (data.length > evidenceByteLimit) return "PNG 文件超出归档预检的证据范围。";
  if (data.length < 33 || !pngSignature.every((byte, index) => data[index] === byte)) return broken;
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  if (view.getUint32(8) !== 13 || view.getUint32(12) !== 0x49484452) return broken;
  const width = view.getUint32(16), height = view.getUint32(20), depth = data[24]!, colour = data[25]!;
  if (!width || !height || width > 0x7fffffff || height > 0x7fffffff
    || !hasPngDepth(colour, depth) || data[26] !== 0 || data[27] !== 0) return broken;
  if (data[28] !== 0) return "交错 PNG 的扫描行尚未验证。";
  const stride = Math.ceil(width * depth * sampleCounts[colour]! / 8) + 1;
  if (stride * height > evidenceByteLimit) return "PNG 扫描行超出归档预检的证据范围。";

  const knownChunks = new Map<string, Uint8Array>();
  let dataStart: number | undefined, dataEnd = 0, compressedSize = 0;
  let dataClosed = false, ended = false, palette = 0;
  let privateChunk: string | undefined, unknownChunk: string | undefined, unknownFormat: string | undefined;
  // Check chunk order and CRC before treating a private chunk name as evidence.
  for (let offset = 8; offset + 12 <= data.length;) {
    const size = view.getUint32(offset), payload = offset + 8, crcAt = payload + size, next = crcAt + 4;
    if (size > 0x7fffffff || next > data.length) return broken;
    const name = String.fromCharCode(...data.subarray(offset + 4, payload));
    if (!/^[A-Za-z]{2}[A-Z][A-Za-z]$/u.test(name) || pngChunkCrc(data.subarray(offset + 4, crcAt)) !== view.getUint32(crcAt)) return broken;
    const started = dataStart !== undefined;
    if (started && name !== "IDAT") dataClosed = true;
    switch (name) {
      case "IHDR":
        if (offset !== 8) return broken;
        break;
      case "PLTE":
        if (palette || started || knownChunks.has("tRNS") || knownChunks.has("bKGD") || colour === 0 || colour === 4 || size < 3 || size > 768 || size % 3 !== 0) return broken;
        palette = size / 3;
        if (colour === 3 && palette > 2 ** depth) return broken;
        break;
      case "IDAT":
        if (dataClosed || (colour === 3 && palette === 0)) return broken;
        dataStart ??= offset;
        dataEnd = next;
        compressedSize += size;
        break;
      case "IEND":
        if (next !== data.length || size !== 0 || !started) return broken;
        ended = true;
        break;
      default:
        if (hasCheckedPngChunk(name)) {
          const content = data.subarray(payload, crcAt);
          if (knownChunks.has(name) || started || (colourChunks.has(name) && palette !== 0)) return broken;
          if (name === "iCCP") {
            if (!checkedPngProfile(content, colour)) unknownChunk ??= name;
          } else if (!isCheckedPngChunk(name, content, colour, palette, depth)) return broken;
          knownChunks.set(name, content);
        } else if (animationChunks.has(name)) {
          unknownFormat ??= "动画 PNG 的分帧结构尚未验证。";
          unknownChunk ??= name;
        } else {
          if ((data[offset + 4]! & 0x20) === 0) unknownFormat ??= `PNG 含尚未验证的关键块 ${name}。`;
          if (/[a-z]/u.test(name[1]!)) privateChunk ??= name;
          else unknownChunk ??= name;
        }
    }
    offset = next;
  }
  if (!ended || dataStart === undefined || !hasConsistentSrgb(knownChunks)) return broken;
  const indexed = colour === 3 && palette < 2 ** depth ? indexedPixelCheck(width, depth, palette) : undefined;
  if (!hasPngScanlines(data.subarray(dataStart, dataEnd), compressedSize, stride, height, indexed)) return broken;
  return {
    dimensions: { width, height },
    format: unknownFormat ? { status: "unverified", note: unknownFormat } : { status: "pass", note: "已验证静态 PNG。" },
    customData: privateChunk ? { status: "fail", note: `PNG 含私有块 ${privateChunk}。` }
      : unknownChunk ? { status: "unverified", note: `PNG 块 ${unknownChunk} 的内容尚未核对。` }
        : { status: "pass", note: "PNG 仅含已核对的标准块。" }
  };
}

/** @param colour - PNG colour type. @param depth - Bits per sample. @returns Whether the pair is standardized. */
function hasPngDepth(colour: number, depth: number): boolean {
  switch (colour) {
    case 0: return [1, 2, 4, 8, 16].includes(depth);
    case 2:
    case 4:
    case 6: return depth === 8 || depth === 16;
    case 3: return [1, 2, 4, 8].includes(depth);
    default: return false;
  }
}

/** @param name - PNG chunk type. @returns Whether this inspection can account for all its bytes. */
function hasCheckedPngChunk(name: string): boolean {
  return colourChunks.has(name) || name === "pHYs" || name === "tRNS" || name === "bKGD";
}

/**
 * Checks fixed public metadata and transparency fields before accepting them as explained bytes.
 * @param name - Supported ancillary chunk type.
 * @param data - Chunk data.
 * @param colour - Image colour type.
 * @param depth - Bits per sample from IHDR.
 * @param palette - Number of entries in the preceding PLTE, or zero.
 * @returns Whether the record has its expected field layout.
 */
function isCheckedPngChunk(name: string, data: Uint8Array, colour: number, palette: number, depth: number): boolean {
  switch (name) {
    case "cHRM": return data.length === 32 && hasPngChromaticities(data);
    case "gAMA": return data.length === 4 && data[0]! < 128 && data.some(byte => byte !== 0);
    case "sRGB": return data.length === 1 && data[0]! <= 3;
    case "pHYs": return data.length === 9 && data[8]! <= 1;
    case "bKGD": {
      if (colour === 3) return data.length === 1 && data[0]! < palette;
      if (data.length !== (colour === 0 || colour === 4 ? 2 : 6)) return false;
      const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
      for (let offset = 0; offset < data.length; offset += 2) if (view.getUint16(offset) >= 2 ** depth) return false;
      return true;
    }
    case "tRNS":
      if (colour === 0) return data.length === 2;
      if (colour === 2) return data.length === 6;
      return colour === 3 && data.length > 0 && data.length <= palette;
    default: return false;
  }
}

/** @param data - Eight encoded CIE coordinates. @returns Whether they are in the CIE xy chromaticity domain. */
function hasPngChromaticities(data: Uint8Array): boolean {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  for (let offset = 0; offset < data.length; offset += 8) {
    if (view.getUint32(offset) + view.getUint32(offset + 4) > 100_000) return false;
  }
  return true;
}

/** @param chunks - Checked public chunks. @returns Whether optional sRGB fallbacks use the specified values. */
function hasConsistentSrgb(chunks: ReadonlyMap<string, Uint8Array>): boolean {
  if (!chunks.has("sRGB")) return true;
  if (chunks.has("iCCP")) return false;
  const gamma = chunks.get("gAMA"), chromaticities = chunks.get("cHRM");
  if (gamma && new DataView(gamma.buffer, gamma.byteOffset, gamma.byteLength).getUint32(0) !== 45455) return false;
  if (!chromaticities) return true;
  const view = new DataView(chromaticities.buffer, chromaticities.byteOffset, chromaticities.byteLength);
  return srgbChromaticities.every((value, index) => view.getUint32(index * 4) === value);
}
