import { encodeRGBAPNG } from "../../../scene/raster/png";
import { readPreviewRaster } from "../../../scene/raster/preview";
import { findSourceEntryPath, resolveSourceLocation } from "../../archive";
import { archiveImageDimensions, rasterSignature } from "../../archive-check/raster/inspect";
import { applySourceEdits, editSourceAttribute } from "../../xml/edits";
import { ofdNamespace, parseSourceXml, sourceChildren } from "../../xml/parse";
import type { SourceEdit } from "../../xml/types";
import type { OFDArchiveStructureChange, OFDArchiveStructureResult } from "../types";
import { jpeg2000Size, singleGif, webpSize } from "./frames";
import { archiveAppearanceBytes } from "./png";
import type { OFDArchiveRasterDecoder } from "./types";

/**
 * Resolve declared image resources, never arbitrary attachments. Shared bytes are decoded
 * once. Other roles keep their own original file until the next reference closure pass.
 * @param source - Normalized ordinary entries. Never written in place.
 * @param changes - Archive report.
 * @param decode - Optional, local single-frame decoder returning unpremultiplied RGBA.
 * @returns A distinct set of entries only when a resource was actually changed.
 */
export async function convertOFDArchiveRasters(source: OFDArchiveStructureResult, changes: OFDArchiveStructureChange[],
  decode?: OFDArchiveRasterDecoder): Promise<ReadonlyMap<string, Uint8Array> | undefined> {
  const entries = new Map(source.entries), replacements = new Map<string, string>();
  for (const path of source.structuralPaths) {
    const { root, text } = parseSourceXml(entries.get(path)!, path);
    if (root.namespace !== ofdNamespace || !["Res", "OFD"].includes(root.localName)) continue;
    const owner = root.localName === "OFD" ? path : resolveSourceLocation(path, (root.attributes.get("BaseLoc")?.value ?? ".") + "/__asset__");
    const edits: SourceEdit[] = [];
    const owners = root.localName === "OFD"
      ? sourceChildren(root, "DocBody").flatMap(body => sourceChildren(body, "DocInfo"))
      : sourceChildren(root, "MultiMedias").flatMap(group => sourceChildren(group, "MultiMedia"))
        .filter(media => media.attributes.get("Type")?.value === "Image");
    for (const media of owners) {
      const files = sourceChildren(media, media.localName === "DocInfo" ? "Cover" : "MediaFile"), file = files[0];
      if (files.length !== 1 || !file || file.children.length) continue;
      const target = findSourceEntryPath(source.entries, resolveSourceLocation(owner, file.text.trim()));
      if (!target) continue;
      const data = source.entries.get(target)!;
      let replacement = replacements.get(target);
      if (!replacement) {
        const image = await convertedRaster(data, target, decode);
        if (!image || image === data) continue;
        const original = rasterSignature(data), jpeg = original === "JPEG";
        const size = archiveImageDimensions(image);
        if (size?.format !== (jpeg ? "JPEG" : "PNG")) throw new Error("转码图像未通过静态结构和扫描数据核验。");
        let serial = replacements.size + 1;
        do { replacement = "ArchiveRaster/Image-" + serial++ + (jpeg ? ".jpg" : ".png"); } while (entries.has(replacement));
        entries.set(replacement, image);
        replacements.set(target, replacement);
        changes.push({ path: target, clause: jpeg || original === "PNG" ? "6.2.6 f" : "6.2.6 e",
          message: jpeg ? "已移除 JPEG 注释，保留原始扫描数据和显示参数。" : original === "PNG"
            ? "已移除 PNG 文本块，保留原像素流和显示参数。" : "已转换为静态 PNG 并复核图像尺寸及扫描行。" });
      }
      edits.push({ start: file.contentAt, end: file.closeAt, value: "/" + replacement });
      if (media.localName === "MultiMedia") editSourceAttribute(media, "Format", replacement.endsWith(".jpg") ? "JPEG" : "PNG", edits);
    }
    if (edits.length) entries.set(path, new TextEncoder().encode(applySourceEdits(text, edits)));
  }
  return replacements.size ? entries : undefined;
}

/** @param data - Original bytes. @param path - Resource path. @param decode - Optional local image decoder.
 * @returns Verified format candidate, or undefined to leave unsupported cases to the strict checker.
 */
export async function convertedRaster(data: Uint8Array, path: string, decode?: OFDArchiveRasterDecoder) {
  const format = rasterSignature(data);
  if (format === "PNG" || format === "JPEG") return archiveAppearanceBytes(data);
  if (format === "WebP" || format === "JPEG2000") {
    if (!decode) return;
    const size = format === "WebP" ? webpSize(data) : jpeg2000Size(data);
    if (!size || size.width <= 0 || size.height <= 0 || size.width * size.height > 16_000_000) return;
    const pixels = await decode({ format, bytes: data.slice(), ...size });
    if (!pixels) return;
    if (pixels.length !== size.width * size.height * 4) throw new Error("解码结果与原始图像尺寸不一致。");
    return encodeRGBAPNG({ ...size, pixels });
  }
  if (format === "JBIG2" && (data.length < 13 || data[8]! & 2 || new DataView(data.buffer, data.byteOffset).getUint32(9) !== 1)) return;
  if (format === "BMP" || format === "TIFF" || format === "JBIG2" || (format === "GIF" && singleGif(data))) {
    return readPreviewRaster(data, path).data;
  }
}
