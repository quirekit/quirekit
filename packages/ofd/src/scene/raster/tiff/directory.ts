import { OFDSourceError } from "../../../preservation/error";
import type { TIFFDirectory, TIFFIntegerField } from "./types";

/** @param data - Resource bytes. @returns Whether the resource declares a classic TIFF or BigTIFF header. */
export function hasTIFFHeader(data: Uint8Array): boolean {
  return (data[0] === 0x49 && data[1] === 0x49 && (data[2] === 42 || data[2] === 43) && data[3] === 0)
    || (data[0] === 0x4d && data[1] === 0x4d && data[2] === 0 && (data[3] === 42 || data[3] === 43));
}

/** @param data - Classic TIFF file bytes. @returns The single image directory and its byte order. */
export function readTIFFDirectory(data: Uint8Array): TIFFDirectory {
  if (data.length < 8) throw new OFDSourceError("TIFF 文件头不完整。");
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const littleEndian = data[0] === 0x49;
  if (!hasTIFFHeader(data) || view.getUint16(2, littleEndian) !== 42) throw new OFDSourceError("暂不支持该 TIFF 文件头。");
  const offset = view.getUint32(4, littleEndian);
  if (offset < 8 || offset + 2 > data.length) throw new OFDSourceError("TIFF 图像目录偏移无效。");
  const count = view.getUint16(offset, littleEndian);
  const end = offset + 2 + count * 12;
  if (end + 4 > data.length) throw new OFDSourceError("TIFF 图像目录不完整。");
  if (view.getUint32(end, littleEndian) !== 0) throw new OFDSourceError("OFD 仅支持单页 TIFF。");

  const entries = new Map<number, number>();
  for (let position = offset + 2; position < end; position += 12) {
    const tag = view.getUint16(position, littleEndian);
    if (entries.has(tag)) throw new OFDSourceError(`TIFF 图像目录含重复标签 ${tag}。`);
    entries.set(tag, position);
  }
  return { view, littleEndian, entries };
}

/**
 * Reads unsigned SHORT or LONG fields without copying strip arrays.
 * @param directory - Image directory and underlying byte view.
 * @param tag - Field identifier.
 * @param count - Required number of values when present.
 * @returns The field, or undefined if absent.
 */
export function readTIFFIntegers(directory: TIFFDirectory, tag: number, count: number): TIFFIntegerField | undefined {
  const entry = directory.entries.get(tag);
  if (entry === undefined) return undefined;
  const { view, littleEndian } = directory;
  const type = view.getUint16(entry + 2, littleEndian);
  if ((type !== 3 && type !== 4) || count === 0 || view.getUint32(entry + 4, littleEndian) !== count) {
    throw new OFDSourceError(`TIFF 标签 ${tag} 的类型或个数无效。`);
  }
  const size = type === 3 ? 2 : 4;
  const offset = size * count <= 4 ? entry + 8 : view.getUint32(entry + 8, littleEndian);
  if (offset < 8 || offset + size * count > view.byteLength) throw new OFDSourceError(`TIFF 标签 ${tag} 的数据偏移无效。`);
  return {
    length: count,
    /** @param index - Index within the checked range. @returns The unsigned field value. */
    at: index => size === 2 ? view.getUint16(offset + index * 2, littleEndian) : view.getUint32(offset + index * 4, littleEndian)
  };
}
