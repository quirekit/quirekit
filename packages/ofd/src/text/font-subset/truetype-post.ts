import { repackSubset, view } from "./truetype/repack";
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
