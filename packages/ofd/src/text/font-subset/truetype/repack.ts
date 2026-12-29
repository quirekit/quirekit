/** @param subset - Original subset header. @param tables - Desired table payloads, including any newly generated tables.
 * @returns sfnt with updated offsets and the OpenType checksums.
 */
export function repackSubset(subset: Uint8Array, tables: ReadonlyMap<string, Uint8Array>): Uint8Array {
  if (tables.size > 4095 || (tables.get("head")?.length ?? 0) < 12) throw new Error("字型表目录或 head 表无效。");
  const directoryEnd = 12 + tables.size * 16;
  const length = [...tables.values()].reduce((total, table) => total + padded(table.length), directoryEnd);
  const result = new Uint8Array(length), output = view(result);
  result.set(subset.subarray(0, 4));
  const selector = Math.floor(Math.log2(tables.size)), search = 16 * (2 ** selector);
  output.setUint16(4, tables.size);
  output.setUint16(6, search);
  output.setUint16(8, selector);
  output.setUint16(10, 16 * tables.size - search);
  let record = 12, offset = directoryEnd, adjustment = 0;
  for (const tag of [...tables.keys()].sort()) {
    const data = tables.get(tag)!;
    for (let index = 0; index < 4; index++) output.setUint8(record + index, tag.charCodeAt(index));
    result.set(data, offset);
    if (tag === "head") {
      adjustment = offset + 8;
      output.setUint32(adjustment, 0);
    }
    output.setUint32(record + 4, checksum(output, offset, padded(data.length)));
    output.setUint32(record + 8, offset);
    output.setUint32(record + 12, data.length);
    offset += padded(data.length);
    record += 16;
  }
  // The head directory checksum excludes checkSumAdjustment; fill that field after summing the file.
  output.setUint32(adjustment, (0xb1b0afba - checksum(output, 0, length)) >>> 0);
  return result;
}

/** @param bytes - Table or font bytes. @returns Big-endian reader and writer for those bytes. */
export function view(bytes: Uint8Array): DataView { return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength); }

/** @param length - Table byte length. @returns Length rounded up to a four-byte boundary. */
function padded(length: number): number { return Math.ceil(length / 4) * 4; }

/** @param data - Four-byte aligned data. @param offset - First word. @param length - Number of aligned bytes.
 * @returns Unsigned 32-bit sfnt checksum.
 */
function checksum(data: DataView, offset: number, length: number): number {
  let sum = 0;
  for (let index = offset; index < offset + length; index += 4) sum = (sum + data.getUint32(index)) >>> 0;
  return sum;
}
