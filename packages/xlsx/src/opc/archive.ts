import { unzipSync } from "fflate";

/** Maximum local file size before copying the compressed archive or reading a browser File. */
export const maximumXlsxInputBytes = 128 * 1024 * 1024;
const maximumExpandedBytes = 128 * 1024 * 1024;
const maximumEntries = 4096;

/** @param byteLength - Compressed file size reported by the host or byte buffer. */
export function assertXlsxInputSize(byteLength: number): void {
  if (byteLength > maximumXlsxInputBytes) throw new Error("XLSX 文件超过 128 MiB，请压缩图片或拆分工作簿。");
}

/** @param size - Running total of either declared or materialized part sizes. */
function checkExpandedSize(size: number): void {
  if (!Number.isSafeInteger(size) || size > maximumExpandedBytes) throw new Error("XLSX 解压后超过 128 MiB，请拆分工作簿。");
}

/** @param count - Total directory entries, including parts newly introduced by a save. */
export function checkEntryCount(count: number): void {
  if (count > maximumEntries) throw new Error("XLSX 内部条目超过 4096 个，请拆分工作簿。");
}

/** @param names - Paths found in the current directory. @param name - Next path in file order. */
export function registerXlsxPath(names: Set<string>, name: string): void {
  if (!name || name.includes("\0") || name === "__proto__" || names.has(name) || name.startsWith("/") || name.includes("\\") || name.split("/").some(part => part === ".." || part === ".")) {
    throw new Error("XLSX 包含无效或重复的部件路径。");
  }
  names.add(name);
  checkEntryCount(names.size);
}

/** @param parts - Exact expanded package, before writing or after extracting its entries. */
export function checkXlsxParts(parts: Readonly<Record<string, Uint8Array>>): void {
  const entries = Object.values(parts);
  checkEntryCount(entries.length);
  checkExpandedSize(entries.reduce((total, part) => total + part.byteLength, 0));
}

/**
 * Reads a bounded local package before XML parsing.
 * @param bytes - Original XLSX file.
 * @returns Exact decompressed parts by case-sensitive OPC path.
 */
export function openArchive(bytes: Uint8Array): Record<string, Uint8Array> {
  assertXlsxInputSize(bytes.byteLength);
  const names = new Set<string>();
  let declared = 0;
  // Inspect the complete directory before allowing the decoder to allocate even the first part.
  unzipSync(bytes, { filter: ({ name, size, originalSize, compression }) => {
    registerXlsxPath(names, name);
    if (compression === 0 && size !== originalSize) throw new Error("XLSX 部件大小与文件目录不符。");
    declared += originalSize;
    checkExpandedSize(declared);
    return false;
  } });
  const archive = unzipSync(bytes, { filter: entry => !entry.name.endsWith("/") });
  checkXlsxParts(archive);
  return archive;
}
