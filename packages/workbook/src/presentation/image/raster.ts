import type { WorkbookRasterMimeType } from "./types";

const pngSignature = [137, 80, 78, 71, 13, 10, 26, 10];
const jpegFrames = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf]);

/** Maximum source bytes for a workbook raster or the media in one edit. */
export const workbookImageByteLimit = 16 * 1024 * 1024;

/** Maximum source pixels for a workbook raster. */
export const workbookImagePixelLimit = 16_000_000;

/** @param bytes - Candidate local raster bytes. @returns Native MIME and dimensions from a bounded PNG or JPEG header. */
export function readWorkbookRaster(bytes: Uint8Array | undefined):
  { mimeType: WorkbookRasterMimeType; width: number; height: number } | undefined {
  if (!(bytes instanceof Uint8Array) || bytes.byteLength < 24 || bytes.byteLength > workbookImageByteLimit) return;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const png = pngSignature.every((value, index) => bytes[index] === value)
    && view.getUint32(8) === 13 && view.getUint32(12) === 0x49484452;
  const size = png ? [view.getUint32(16), view.getUint32(20)] as const : jpegSize(view);
  if (!size) return;
  const [width, height] = size;
  if (!width || !height || width * height > workbookImagePixelLimit) return;
  return { mimeType: png ? "image/png" : "image/jpeg", width, height };
}

/** @param view - Image part with enough bytes for the leading marker.
 * @returns Dimensions from the first JPEG frame header. */
function jpegSize(view: DataView): readonly [number, number] | undefined {
  if (view.getUint16(0) !== 0xffd8) return;
  let offset = 2;
  while (offset + 3 < view.byteLength) {
    if (view.getUint8(offset++) !== 0xff) return;
    while (offset < view.byteLength && view.getUint8(offset) === 0xff) offset++;
    if (offset + 2 >= view.byteLength) return;
    const type = view.getUint8(offset++);
    if (type === 0xda || type === 0xd9) return;
    const length = view.getUint16(offset);
    if (length < 2 || offset + length > view.byteLength) return;
    if (jpegFrames.has(type)) return length >= 8 ? [view.getUint16(offset + 5), view.getUint16(offset + 3)] : undefined;
    offset += length;
  }
}
