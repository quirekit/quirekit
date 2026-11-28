import { detectSfntType, validateSfntTableDirectory } from "./sfnt";
import { subsetOFDFont } from "./subset";
import { verifyRetainedTrueTypeHinting } from "./truetype-hinting";
import { preserveTrueTypePost } from "./truetype-post";

const requiredTables = ["cmap", "head", "hhea", "hmtx", "maxp", "name", "OS/2", "post", "loca", "glyf"];
const variantTables = ["fvar", "gvar", "COLR", "CPAL", "SVG ", "sbix", "CBDT", "CBLC", "EBDT", "EBLC"];

/**
 * Produces a standalone static TrueType subset for archival OFD, retaining source glyph numbering and hinting.
 * @param data - Embedded source face bytes.
 * @param codePoints - Unicode character codes drawn with this face.
 * @param glyphIds - Glyph IDs explicitly addressed by OFD objects or resolved from the cmap.
 * @returns Subset with verified glyphs, naming records, embedding flags and TrueType instructions.
 */
export async function subsetOFDArchiveTrueType(data: Uint8Array, codePoints: ReadonlySet<number>, glyphIds: ReadonlySet<number>): Promise<Uint8Array> {
  if (detectSfntType(data) !== "ttf") throw new Error("当前归档字型核验要求单一静态 TrueType 轮廓。");
  const source = validateSfntTableDirectory(data);
  if (variantTables.some(tag => source.has(tag))) throw new Error("可变字型或带彩色、位图字形的字体尚需归档核验。");
  const rights = embeddingFlags(source);
  if ((rights & 0x0302) !== 0) throw new Error("字体的嵌入标志限制嵌入、轮廓使用或子集化。");

  const bytes = await subsetOFDFont(data, { codePoints, glyphIds, retainGlyphIds: true, preserveHinting: true,
    preserveKerning: true, preserveNames: true });
  const subset = validateSfntTableDirectory(bytes);
  if (embeddingFlags(subset) !== rights) throw new Error("字体子集的嵌入标志有变化。");
  for (const tag of ["name", "cvt ", "fpgm", "prep", "gasp"]) {
    const before = source.get(tag), after = subset.get(tag);
    if (before && !equalFontData(before, after)) throw new Error(`字体子集未完整保留 ${tag.trim()} 数据。`);
  }
  verifyRetainedTrueTypeHinting(source, subset);
  return preserveTrueTypePost(bytes, source);
}

/** @param tables - Font table payloads. @returns OS/2 fsType after checking the required tables. */
function embeddingFlags(tables: ReadonlyMap<string, Uint8Array>): number {
  const missing = requiredTables.filter(tag => !tables.get(tag)?.length);
  const os2 = tables.get("OS/2");
  if (missing.length || !os2 || os2.length < 10) throw new Error(`字体缺少可以核验的 OpenType 表${missing.length ? ` ${missing.join("、")}` : " OS/2"}。`);
  return new DataView(os2.buffer, os2.byteOffset, os2.byteLength).getUint16(8);
}

/** @param left - Source data. @param right - Candidate data. @returns Whether every byte is retained. */
function equalFontData(left: Uint8Array, right: Uint8Array | undefined): boolean {
  return right !== undefined && left.length === right.length && left.every((byte, index) => byte === right[index]);
}
