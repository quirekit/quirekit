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
    if (root.namespace !== ofdNamespace || root.localName !== "Res") continue;
    const owner = resolveSourceLocation(path, (root.attributes.get("BaseLoc")?.value ?? ".") + "/__asset__");
    const edits: SourceEdit[] = [];
    for (const group of sourceChildren(root, "MultiMedias")) for (const media of sourceChildren(group, "MultiMedia")) {
      const files = sourceChildren(media, "MediaFile"), file = files[0];
      if (media.attributes.get("Type")?.value !== "Image" || files.length !== 1 || !file || file.children.length) continue;
      const target = findSourceEntryPath(source.entries, resolveSourceLocation(owner, file.text.trim()));
      if (!target) continue;
      const data = source.entries.get(target)!;
      let replacement = replacements.get(target);
      if (!replacement) {
        const png = await convertedRaster(data, target, decode);
        if (!png || png === data) continue;
        const size = archiveImageDimensions(png);
        if (size?.format !== "PNG") throw new Error("转码输出未通过静态 PNG 结构和扫描行检查。");
        let serial = replacements.size + 1;
        do { replacement = "ArchiveRaster/Image-" + serial++ + ".png"; } while (entries.has(replacement));
        entries.set(replacement, png);
        replacements.set(target, replacement);
        const textOnly = rasterSignature(data) === "PNG";
        changes.push({ path: target, clause: textOnly ? "6.2.6 f" : "6.2.6 e",
          message: textOnly ? "已移除 PNG 文本块，保留原像素流和显示参数。" : "已转换为静态 PNG 并复核图像尺寸及扫描行。" });
      }
      edits.push({ start: file.contentAt, end: file.closeAt, value: "/" + replacement });
      editSourceAttribute(media, "Format", "PNG", edits);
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
  if (format === "PNG") return archiveAppearanceBytes(data);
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
