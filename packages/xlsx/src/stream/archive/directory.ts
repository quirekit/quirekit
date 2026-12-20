import { checkEntryCount, registerXlsxPath } from "../../opc/archive";
import type { Member } from "./types";

const mib = 1024 * 1024;
/** Maximum compressed size for bounded local viewing, independent of editable admission. */
export const maximumXlsxViewBytes = 256 * mib;
const invalid = "XLSX 文件目录无效，或使用了不支持的分卷、加密或 ZIP64 格式。";

/** @param file - Immutable local source. @param from - Start offset. @param size - Exact byte count.
 * @returns Bytes of a complete interval from this file version. */
export async function slice(file: Blob, from: number, size: number): Promise<Uint8Array<ArrayBuffer>> {
  if (from < 0 || size < 0 || from + size > file.size) throw new Error(invalid);
  const bytes = new Uint8Array(await file.slice(from, from + size).arrayBuffer());
  if (bytes.length !== size) throw new Error("无法读取完整文件，请重新选择原件。");
  return bytes;
}

/** @param file - Browser blob. @returns Bounded directory location and expected record count. */
async function locate(file: Blob) {
  if (file.size > maximumXlsxViewBytes) throw new Error("XLSX 文件超过 256 MiB，请拆分工作簿。");
  const tail = Math.min(file.size, 65535 + 22);
  const view = new DataView((await slice(file, file.size - tail, tail)).buffer);
  for (let i = tail - 22; i >= 0; i--) {
    if (view.getUint32(i, true) !== 0x06054b50 || view.getUint16(i + 20, true) !== tail - i - 22) continue;
    const count = view.getUint16(i + 10, true), offset = view.getUint32(i + 16, true), size = view.getUint32(i + 12, true);
    checkEntryCount(count);
    if (!count || view.getUint32(i + 4, true) || count !== view.getUint16(i + 8, true)
      || offset + size !== file.size - tail + i || size > 4 * mib) throw new Error(invalid);
    return { count, offset, size };
  }
  throw new Error(invalid);
}

/** @param file - Local archive. @returns Non-overlapping members and the complete declared expansion. */
export async function directory(file: Blob) {
  const { count, offset, size } = await locate(file);
  const bytes = await slice(file, offset, size);
  const view = new DataView(bytes.buffer);
  const names = new Set<string>(), decoder = new TextDecoder("utf-8", { fatal: true });
  const entries: Omit<Member, "end">[] = [];
  let at = 0, expanded = 0;
  for (let i = 0; i < count; i++) {
    if (at + 46 > size || view.getUint32(at, true) !== 0x02014b50 || view.getUint16(at + 34, true)) throw new Error(invalid);
    const flags = view.getUint16(at + 8, true), method = view.getUint16(at + 10, true);
    const checksum = view.getUint32(at + 16, true), compressed = view.getUint32(at + 20, true), length = view.getUint32(at + 24, true);
    const pathSize = view.getUint16(at + 28, true), start = view.getUint32(at + 42, true);
    if (!pathSize || pathSize > 4096 || flags & ~0x080e || method !== 0 && method !== 8 || !method && compressed !== length) throw new Error(invalid);
    const path = decoder.decode(bytes.subarray(at + 46, at + 46 + pathSize));
    registerXlsxPath(names, path);
    at += 46 + pathSize + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
    expanded += length;
    if (expanded > 512 * mib) throw new Error("XLSX 解压后超过本地查看上限 512 MiB，请拆分工作簿。");
    entries.push({ path, flags, method, checksum, size: compressed, length, start });
  }
  if (at !== size) throw new Error(invalid);
  // A selected entry may never consume the local header or payload of another member.
  entries.sort((a, b) => a.start - b.start);
  const members = new Map<string, Member>();
  entries.forEach((entry, index) => {
    const end = entries[index + 1]?.start ?? offset;
    if (entry.start + 30 + entry.size > end) throw new Error(invalid);
    members.set(entry.path, { ...entry, end });
  });
  return { members, expanded };
}
