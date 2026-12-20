import { attributeValue, childElements, directText, walkElements } from "../../xml/query";
import { directoryOf, reportClause, resolveLocation, type ClauseContext } from "../context";

/**
 * Checks embedded font files and image media against their declared formats.
 *
 * Table 44 requires embedded fonts in OpenType format (TrueType or CFF outlines,
 * not WOFF); table 19 lists BMP, JPEG, PNG, TIFF and AVS media, and a declared
 * `Format` must match the data.
 *
 * @param context - Clause context.
 */
export function checkResourceFiles(context: ClauseContext): void {
  for (const { part, root } of context.parts) {
    if (root.local !== "Res") {
      continue;
    }
    const base =
      resolveLocation(directoryOf(part), attributeValue(root, "BaseLoc") ?? "") ??
      directoryOf(part);
    walkElements(root, (element, path, ancestors) => {
      const site = { part, path, element, ancestors };
      const file = childElements(element).find(
        child => child.local === "FontFile" || child.local === "MediaFile"
      );

      if (!file) {
        return;
      }

      const target = resolveLocation(base, directText(file).trim());
      const bytes = target === undefined ? undefined : context.entries.get(target);

      if (!bytes) {
        return;
      }

      const signature = sniff(bytes);

      if (file.local === "FontFile" && !["truetype", "cff", "collection"].includes(signature)) {
        reportClause(
          context,
          site,
          "font-format",
          "Font/FontFile",
          "11.1 表 44",
          `内嵌字型文件 ${target} 是 ${signature}，标准要求 OpenType 格式`
        );
      }

      const format = attributeValue(element, "Format")?.toUpperCase();

      if (file.local === "MediaFile" && attributeValue(element, "Type") === "Image") {
        const actual = { png: "PNG", jpeg: "JPEG", bmp: "BMP", tiff: "TIFF" }[signature];
        if (actual === undefined) {
          reportClause(
            context,
            site,
            "media-format",
            "MultiMedia/MediaFile",
            "7.9 表 19",
            `图像文件 ${target} 不是 BMP/JPEG/PNG/TIFF（识别为 ${signature}）`
          );
        } else if (
          format !== undefined &&
          format !== actual &&
          !(format === "JPG" && actual === "JPEG")
        ) {
          reportClause(
            context,
            site,
            "media-format",
            "MultiMedia@Format",
            "7.9 表 19",
            `声明格式 ${format} 与文件实际格式 ${actual} 不符`
          );
        }
      }
    });
  }
}

/**
 * Identifies a font or image container by its leading bytes.
 *
 * @param bytes - File bytes.
 * @returns Short format label, or `unknown`.
 */
function sniff(bytes: Uint8Array): string {
  const head = String.fromCharCode(...bytes.slice(0, 4));
  if (head === "\u0000\u0001\u0000\u0000" || head === "true") {
    return "truetype";
  }
  if (head === "OTTO") {
    return "cff";
  }
  if (head === "ttcf") {
    return "collection";
  }
  if (head === "wOFF" || head === "wOF2") {
    return head === "wOFF" ? "WOFF" : "WOFF2";
  }
  if (head === "\u0089PNG") {
    return "png";
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    return "jpeg";
  }
  if (head.startsWith("BM")) {
    return "bmp";
  }
  if (head === "II*\u0000" || head === "MM\u0000*") {
    return "tiff";
  }
  return "unknown";
}
