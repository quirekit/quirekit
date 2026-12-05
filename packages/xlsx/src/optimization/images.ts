import { readWorkbookRaster } from "@quirekit/workbook";
import { compressibleXlsxImageParts } from "./image-references";
import type { XlsxOptimizationPackage, XlsxImageCompressor, XlsxOptimizationImage } from "./types";

/** @param bytes - Recognized PNG. @returns Whether the image is static and its data has a valid leading chunk sequence. */
function staticPng(bytes: Uint8Array): boolean {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let offset = 8; offset + 12 <= view.byteLength;) {
    const length = view.getUint32(offset), type = view.getUint32(offset + 4);
    offset += length + 12;
    if (offset > view.byteLength || type === 0x6163544c) return false; // acTL before IDAT signals animated PNG.
    if (type === 0x49444154) return true;
  }
  return false;
}

/** @param image - Original raster header. @param copy - Host-encoded replacement.
 * @returns Whether the smaller output keeps its MIME type and proportions after scaling and orientation. */
function smallerRaster(image: XlsxOptimizationImage, copy: Uint8Array): boolean {
  if (copy.byteLength >= image.bytes.byteLength) return false;
  const header = readWorkbookRaster(copy);
  if (!header || header.mimeType !== image.mimeType) return false;
  const long = Math.max(image.width, image.height), reduced = Math.max(header.width, header.height);
  return reduced <= long && Math.abs(Math.min(header.width, header.height) - Math.min(image.width, image.height) * reduced / long) <= 1;
}

/** @param source - Native parts and media metadata. @param encode - Host compressor.
 * @returns Verified media replacements, independent of all workbook XML. */
export async function compressXlsxImageParts(source: XlsxOptimizationPackage, encode: XlsxImageCompressor): Promise<ReadonlyMap<string, Uint8Array>> {
  const replacements = new Map<string, Uint8Array>();
  for (const [path, mimeType] of compressibleXlsxImageParts(source)) {
    const bytes = source.parts[path];
    const header = readWorkbookRaster(bytes);
    if (!bytes || header?.mimeType !== mimeType || (mimeType === "image/png" && !staticPng(bytes))) continue;
    // Detach one eligible resource at a time. A failed encoder leaves its original bytes available for the ZIP.
    const image = { ...header, bytes: bytes.slice() };
    try {
      const compressed = await encode(image);
      if (compressed && smallerRaster(image, compressed)) replacements.set(path, compressed.slice());
    } catch { /* Keep media the host was unable to decode or re-encode. */ }
  }
  return replacements;
}
