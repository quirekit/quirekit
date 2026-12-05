import { unzipSync } from "fflate";

/** Largest compressed XLSX archive accepted by the native reader. */
export const maximumXlsxInputBytes = 32 * 1024 * 1024;

/**
 * Reads a bounded local package before XML parsing.
 * @param bytes - Original XLSX file.
 * @returns Exact decompressed parts by case-sensitive OPC path.
 */
export function openArchive(bytes: Uint8Array): Record<string, Uint8Array> {
  if (bytes.length > maximumXlsxInputBytes) throw new Error("此工作台能打开 32 MiB 以内的 XLSX 文件。");
  const names = new Set<string>();
  let declared = 0;
  const archive = unzipSync(bytes, { filter: entry => {
    const { name } = entry;
    if (name === "__proto__" || names.has(name) || name.startsWith("/") || name.includes("\\") || name.split("/").some(part => part === ".." || part === ".")) {
      throw new Error("XLSX 包含无效或重复的部件路径。");
    }
    names.add(name);
    declared += entry.originalSize;
    if (names.size > 4096 || declared > 128 * 1024 * 1024) throw new Error("XLSX 解包体积超过工作台的读取范围。");
    return !name.endsWith("/");
  } });
  if (Object.values(archive).reduce((total, bytes) => total + bytes.length, 0) > 128 * 1024 * 1024) {
    throw new Error("XLSX 实际解包体积超过工作台的读取范围。");
  }
  return archive;
}
