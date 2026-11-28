import { validateSfntTableDirectory } from "./sfnt";

/**
 * Retains the source post metrics and names for every glyph slot kept in a static TrueType subset.
 * @param subset - HarfBuzz output with original glyph numbering retained.
 * @param sourceTables - Bounded table payloads of the original face.
 * @returns Repacked subset with the original post data for retained slots.
 */
export function preserveTrueTypePost(subset: Uint8Array, sourceTables: ReadonlyMap<string, Uint8Array>): Uint8Array {
  const tables = new Map(validateSfntTableDirectory(subset));
  const post = sourceTables.get("post")!, originalCount = view(sourceTables.get("maxp")!).getUint16(4);
  const count = view(tables.get("maxp")!).getUint16(4);
  const replacement = retainedPost(post, originalCount, count);
  if (replacement.length === tables.get("post")?.length && replacement.every((byte, index) => byte === tables.get("post")![index])) return subset;
  tables.set("post", replacement);
  return repackSubset(subset, tables);
}

/** @param post - Source post table. @param original - Number of source glyphs. @param count - Retained glyph slots.
 * @returns Original metrics and name records valid for the retained numbering.
 */
function retainedPost(post: Uint8Array, original: number, count: number): Uint8Array {
  if (post.length < 32 || count > original) throw new Error("字体的 post 字形名称范围无效。");
  const input = view(post), version = input.getUint32(0);
  if (version === 0x00030000 && post.length === 32) return post;
  if (version !== 0x00020000 && (version !== 0x00010000 || original !== 258 || post.length !== 32)) {
    throw new Error("尚不能核验此字体的 post 表格式。");
  }
  const stringsAt = 34 + original * 2;
  if (version === 0x00020000 && (post.length < stringsAt || input.getUint16(32) !== original)) {
    throw new Error("字体的 post 字形名称数量与 maxp 不一致。");
  }
  const indices = Array.from({ length: count }, (_, id) => version === 0x00010000 ? id : input.getUint16(34 + id * 2));
  const highest = indices.reduce((max, index) => Math.max(max, index), 257);
  let end = stringsAt;
  for (let index = 258; index <= highest; index++) {
    const length = post[end];
    if (length === undefined || length > 63 || end + length + 1 > post.length) throw new Error("字体的 post 字形名称超过表范围。");
    if (post.subarray(end + 1, end + length + 1).some(byte => !isPostNameCharacter(byte))) {
      throw new Error("字体的 post 字形名称含不支持的字符。");
    }
    end += length + 1;
  }
  const result = new Uint8Array(34 + count * 2 + end - stringsAt), output = view(result);
  result.set(post.subarray(0, 32));
  output.setUint32(0, 0x00020000);
  output.setUint16(32, count);
  indices.forEach((name, index) => output.setUint16(34 + index * 2, name));
  result.set(post.subarray(stringsAt, end), 34 + count * 2);
  return result;
}

/** @param byte - ASCII name byte. @returns Whether OpenType permits it in a glyph name. */
function isPostNameCharacter(byte: number): boolean {
  return byte === 0x2e || byte === 0x5f || byte >= 0x30 && byte <= 0x39
    || byte >= 0x41 && byte <= 0x5a || byte >= 0x61 && byte <= 0x7a;
}

/** @param subset - Original subset header. @param tables - Desired table payloads, in directory order.
 * @returns sfnt with updated offsets and the OpenType checksums.
 */
function repackSubset(subset: Uint8Array, tables: ReadonlyMap<string, Uint8Array>): Uint8Array {
  const directoryEnd = 12 + tables.size * 16;
  const length = [...tables.values()].reduce((total, table) => total + padded(table.length), directoryEnd);
  const result = new Uint8Array(length), output = view(result);
  result.set(subset.subarray(0, 12));
  let record = 12, offset = directoryEnd, adjustment = 0;
  for (const [tag, data] of tables) {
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
function view(bytes: Uint8Array): DataView { return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength); }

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
