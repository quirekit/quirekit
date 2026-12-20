import { Inflate } from "fflate";
import { slice } from "./directory";
import type { Member } from "./types";

const corrupt = "XLSX 部件与文件目录不符或校验失败，请重新选择原件。";
const table = Uint32Array.from({ length: 256 }, (_, value) => {
  for (let bit = 0; bit < 8; bit++) value = value & 1 ? (value >>> 1) ^ 0xedb88320 : value >>> 1;
  return value;
});

/** @param file - Local file. @param entry - Validated central record.
 * @returns Start of this entry's compressed data after verifying its local header. */
async function startOf(file: Blob, entry: Member): Promise<number> {
  const header = new DataView((await slice(file, entry.start, 30)).buffer);
  const nameLength = header.getUint16(26, true);
  const start = entry.start + 30 + nameLength + header.getUint16(28, true);
  if (header.getUint32(0, true) !== 0x04034b50 || header.getUint16(6, true) !== entry.flags
    || header.getUint16(8, true) !== entry.method || start + entry.size > entry.end || nameLength > 4096
    || (!(entry.flags & 8) && (header.getUint32(14, true) !== entry.checksum
      || header.getUint32(18, true) !== entry.size || header.getUint32(22, true) !== entry.length))
    || new TextDecoder("utf-8", { fatal: true }).decode(await slice(file, entry.start + 30, nameLength)) !== entry.path) throw new Error(corrupt);
  return start;
}

/** @param file - Local file. @param entry - Selected central-directory record.
 * @param signal - Optional lifetime of the operation.
 * @returns A resumable stream. Only normal exhaustion certifies both length and checksum. */
export async function* partChunks(file: Blob, entry: Member, signal?: AbortSignal): AsyncGenerator<Uint8Array> {
  signal?.throwIfAborted();
  const start = await startOf(file, entry);
  let count = 0, crc = -1;
  const ready: Uint8Array[] = [];
  /** @param data - Bounded output of one input step. */
  function receive(data: Uint8Array): void {
    count += data.length;
    if (count > entry.length) throw new Error(corrupt);
    for (let i = 0; i < data.length; i++) crc = table[(crc ^ data[i]!) & 255]! ^ (crc >>> 8);
    if (data.length) ready.push(data);
  }
  const inflater = entry.method === 8 ? new Inflate(receive) : undefined;
  for (let offset = 0; offset < entry.size; offset += 65536) {
    const bytes = await slice(file, start + offset, Math.min(65536, entry.size - offset));
    signal?.throwIfAborted();
    // Limit expansion before the declared-size check, even for a highly repetitive DEFLATE stream.
    for (let i = 0; i < bytes.length; i += inflater ? 4096 : bytes.length) {
      if (inflater) inflater.push(bytes.subarray(i, i + 4096), offset + i + 4096 >= entry.size);
      else receive(bytes);
      for (const chunk of ready) yield chunk;
      ready.length = 0;
      signal?.throwIfAborted();
    }
  }
  if (count !== entry.length || (~crc >>> 0) !== entry.checksum) throw new Error(corrupt);
  signal?.throwIfAborted();
}

/** @param entry - Workbook metadata subject to the same size limit for DOM and streamed readers. */
export function checkMetadataSize(entry: Member): void {
  if (entry.length > 2 * 1024 * 1024) throw new Error("工作簿目录或样式过大，无法在本地查看。");
}

/** @param file - Local file. @param entry - Workbook metadata, never a worksheet, string table or media.
 * @param signal - Optional read lifetime. @returns Verified, size-limited metadata. */
export async function metadata(file: Blob, entry: Member, signal?: AbortSignal): Promise<Uint8Array> {
  checkMetadataSize(entry);
  const result = new Uint8Array(entry.length);
  let at = 0;
  for await (const chunk of partChunks(file, entry, signal)) { result.set(chunk, at); at += chunk.length; }
  return result;
}
