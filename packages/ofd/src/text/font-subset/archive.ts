import { detectSfntType, validateSfntTableDirectory } from "./sfnt";
import { subsetOFDFont } from "./subset";
import { verifyRetainedTrueTypeHinting } from "./truetype-hinting";
import { preserveTrueTypePost } from "./truetype-post";

const requiredTables = ["cmap", "head", "hhea", "hmtx", "maxp", "name", "OS/2", "post"];
const variantTables = ["fvar", "gvar", "COLR", "CPAL", "SVG ", "sbix", "CBDT", "CBLC"];

/**
 * Produces a standalone static TrueType subset for archival OFD, retaining source glyph numbering and hinting.
 * @param data - Embedded source face bytes.
 * @param codePoints - Unicode character codes drawn with this face.
 * @param glyphIds - Glyph IDs explicitly addressed by OFD objects or resolved from the cmap.
 * @returns Subset with verified glyphs, naming records, embedding flags and TrueType instructions.
 */
export async function subsetOFDArchiveTrueType(data: Uint8Array, codePoints: ReadonlySet<number>, glyphIds: ReadonlySet<number>): Promise<Uint8Array> {
  if (detectSfntType(data) !== "ttf") throw new Error("当前归档字型核验要求单一静态 TrueType 轮廓。");
  return subsetOFDArchiveFont(data, codePoints, glyphIds);
}

/**
 * Retains the original OpenType outline flavor. Static CFF stores curves and hints in CFF charstrings,
 * whereas TrueType uses the glyf and loca pair plus any existing instruction tables.
 * @param data - A single embedded sfnt face.
 * @param codePoints - Required Unicode scalar mappings.
 * @param glyphIds - Explicit and resolved glyphs, kept at their original indices.
 * @returns Checked subset with unchanged mappings, outlines and metadata.
 */
export async function subsetOFDArchiveFont(data: Uint8Array, codePoints: ReadonlySet<number>, glyphIds: ReadonlySet<number>): Promise<Uint8Array> {
  const type = detectSfntType(data);
  if (!type) throw new Error("无法确认嵌入字型的 OpenType 轮廓类型。");
  const outlines = type === "ttf" ? ["loca", "glyf"] : ["CFF "];
  const source = validateSfntTableDirectory(data);
  if (variantTables.some(tag => source.has(tag))) throw new Error("可变字型或带彩色、位图字形的字体尚需归档核验。");
  // Monochrome small-size strikes may accompany complete TrueType contours. Only those
  // contours are used for fixed OFD graphics, and every demanded outline is verified below.
  if (source.has("EBDT") !== source.has("EBLC") || (type !== "ttf" && source.has("EBDT"))) {
    throw new Error("字型位图表与 TrueType 轮廓不匹配。");
  }
  const rights = embeddingFlags(source, outlines);
  if ((rights & 0x0302) !== 0) throw new Error("字体的嵌入标志限制嵌入、轮廓使用或子集化。");

  const bytes = await subsetOFDFont(data, { codePoints, glyphIds, retainGlyphIds: true, preserveHinting: true,
    preserveKerning: true, preserveNames: true });
  const subset = validateSfntTableDirectory(bytes);
  if (embeddingFlags(subset, outlines) !== rights) throw new Error("字体子集的嵌入标志有变化。");
  for (const tag of ["name", "cvt ", "fpgm", "prep", "gasp"]) {
    const before = source.get(tag), after = subset.get(tag);
    if (before && !equalFontData(before, after)) throw new Error(`字体子集未完整保留 ${tag.trim()} 数据。`);
  }
  if (type === "otf") {
    if (!equalFontData(source.get("post")!, subset.get("post"))) throw new Error("CFF 子集的 post 表发生变化。");
    return bytes;
  }
  verifyRetainedTrueTypeHinting(source, subset);
  return preserveTrueTypePost(bytes, source);
}

/** @param tables - Font table payloads. @param outlines - Required tables for this outline flavor. @returns OS/2 fsType after checking the required tables. */
function embeddingFlags(tables: ReadonlyMap<string, Uint8Array>, outlines: string[]): number {
  const missing = [...requiredTables, ...outlines].filter(tag => !tables.get(tag)?.length);
  const os2 = tables.get("OS/2");
  if (missing.length || !os2 || os2.length < 10) throw new Error(`字体缺少可以核验的 OpenType 表${missing.length ? ` ${missing.join("、")}` : " OS/2"}。`);
  return new DataView(os2.buffer, os2.byteOffset, os2.byteLength).getUint16(8);
}

/** @param left - Source data. @param right - Candidate data. @returns Whether every byte is retained. */
function equalFontData(left: Uint8Array, right: Uint8Array | undefined): boolean {
  return right !== undefined && left.length === right.length && left.every((byte, index) => byte === right[index]);
}
