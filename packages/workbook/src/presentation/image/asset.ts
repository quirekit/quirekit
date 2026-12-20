import { WorkbookError } from "../../model/error";
import { readWorkbookRaster, workbookImageByteLimit } from "./raster";
import type { WorkbookCellImageAsset, WorkbookImageCell, WorkbookRasterAsset } from "./types";

/** Maximum alternative text length in a native worksheet. */
export const workbookImageAltLimit = 32_767;

/** Pattern shared between the serialized ID contract and its command schema. */
export const workbookImageIdPattern = "^[A-Za-z0-9._:-]{1,255}$";

/** Maximum encoded size before decoding the native media. */
export const workbookImageBase64Limit = Math.ceil(workbookImageByteLimit / 3) * 4;

const imageId = new RegExp(workbookImageIdPattern, "u");
const presentations = new WeakMap<WorkbookRasterAsset, WorkbookCellImageAsset>();

/** @param data - Known base64 media payload. @returns Owned raster bytes. */
function decode(data: string): Uint8Array<ArrayBuffer> {
  if ("fromBase64" in Uint8Array && typeof Uint8Array.fromBase64 === "function") return Uint8Array.fromBase64(data);
  // Iterating a large string through Uint8Array.from can materialize an intermediate array of characters.
  const binary = atob(data);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

/** @param bytes - Validated raster input. @returns Padded, portable base64. */
function encode(bytes: Uint8Array): string {
  if ("toBase64" in bytes && typeof bytes.toBase64 === "function") return bytes.toBase64();
  const pieces: string[] = [];
  const step = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += step) {
    pieces.push(String.fromCharCode(...bytes.subarray(offset, offset + step)));
  }
  return btoa(pieces.join(""));
}

/** @param record - New, detached value. @param header - Verified dimensions and MIME. @returns Immutable asset and cached presentation. */
function seal(record: WorkbookRasterAsset, header: NonNullable<ReturnType<typeof readWorkbookRaster>>): WorkbookRasterAsset {
  const asset = Object.freeze(record);
  presentations.set(asset, Object.freeze({ ...header,
    /** @returns Owned source bytes. */
    bytes() { return decode(asset.data); }
  }));
  return asset;
}

/** @param id - Workbook-local resource ID. @param bytes - Original media. @returns Validated encoded asset. */
export function createWorkbookImageAsset(id: string, bytes: Uint8Array): WorkbookRasterAsset {
  const header = readWorkbookRaster(bytes);
  if (!header) throw new WorkbookError("invalid-input", "Choose a PNG or JPEG image within the workbook size limits.");
  assertImageId(id);
  return seal({ id, mimeType: header.mimeType, data: encode(bytes) }, header);
}

/** @param input - Resource accepted from a command, checkpoint, or journal. @returns Validated immutable asset. */
export function copyWorkbookImageAsset(input: WorkbookRasterAsset): WorkbookRasterAsset {
  if (presentations.has(input)) return input;
  if (!input || typeof input !== "object") throw new WorkbookError("invalid-input", "A workbook image needs an asset record.");
  const { id, mimeType, data } = input;
  assertImageId(id);
  if (typeof data !== "string" || data.length === 0 || data.length > workbookImageBase64Limit
    || data.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/u.test(data)) {
    throw new WorkbookError("invalid-input", "A workbook image needs bounded base64 media.");
  }
  const header = readWorkbookRaster(decode(data));
  if (!header || header.mimeType !== mimeType) throw new WorkbookError("invalid-input", "Use a PNG or JPEG image with a matching media type.");
  return seal({ id, mimeType, data }, header);
}

/** @param record - A registered or portable workbook image asset. @returns Its lazy raster presentation. */
export function workbookImagePresentation(record: WorkbookRasterAsset): WorkbookCellImageAsset {
  return presentations.get(copyWorkbookImageAsset(record))!;
}

/** @param input - Image authored by a caller. @returns An immutable placement reference. */
export function copyWorkbookImageCell(input: WorkbookImageCell): WorkbookImageCell {
  const { assetId, alt } = input;
  assertImageId(assetId);
  if (alt !== undefined && (typeof alt !== "string" || alt.length > workbookImageAltLimit)) {
    throw new WorkbookError("invalid-input", "Use shorter, plain alternative text for the workbook image.");
  }
  return Object.freeze({ kind: "image", assetId, ...(alt && { alt }) });
}

/** @param id - Reference or asset identity accepted from a client. */
function assertImageId(id: string): void {
  if (typeof id !== "string" || !imageId.test(id)) throw new WorkbookError("invalid-input", "Use a valid workbook image asset ID.");
}
