import { OFDSourceError } from "../error";
import { decodeSourceText, encodeSourceCdata, encodeSourceText } from "../text/codec";
import { editSourceGlyphs, readSourceGlyphs } from "../text/glyphs";
import { sourceChildren } from "../xml/parse";
import type { SourceElement } from "../xml/types";
import type { ArchivePartEdits } from "./types";

/**
 * Restores legible legacy spaces and Appendix A's per-TextCode mapping order.
 * Mixed layouts, incomplete mappings and private metadata are left to the schema and glyph checks.
 * @param drawing - Original native TextObject.
 * @param part - Non-overlapping edits to its containing XML part.
 */
export function normalizeArchiveText(drawing: SourceElement, part: ArchivePartEdits): void {
  const codes = sourceChildren(drawing, "TextCode"), last = codes.at(-1);
  for (const code of codes) {
    if (!code.text.includes("\\0020") || code.children.length || code.textRanges.length !== 1) continue;
    const range = code.textRanges[0]!, text = decodeSourceText(code.text);
    // The existing encoder protects edge spaces, literal backslashes and required control escapes.
    part.edits.push({ ...range, value: range.cdata ? encodeSourceCdata(text) : encodeSourceText(text) });
    part.changes.push({ clause: "GB/T 33190 11.2", path: part.path, message: "将旧版文字空格转义改为 XML 可直接承载的空格。" });
  }
  const mappings = sourceChildren(drawing, "CGTransform");
  if (!last || !mappings.length || mappings.some(mapping => mapping.text.trim()) || codes.some(code => code.children.length)) return;
  const trailing = mappings.every(mapping => mapping.outerStart >= last.outerEnd);
  const leading = codes.length > 1 && mappings.every(mapping => mapping.outerEnd <= codes[0]!.outerStart);
  if (!leading && !trailing) return;
  const counts = codes.map(code => Array.from(decodeSourceText(code.text)).length);
  if (leading && !counts.slice(1).some(count => count > 0)) return;
  try {
    // Use the same scalar indexing as the reader. Only a complete one-to-one sequence can
    // be partitioned into local CodePosition runs without changing the selected glyphs.
    const glyphs = readSourceGlyphs(drawing, counts);
    if (!glyphs || glyphs === "partial") return;
    editSourceGlyphs(drawing, glyphs, counts, part.edits);
    part.changes.push({ clause: "GB/T 33190 附录 A", path: part.path,
      message: `已按文字段拆分${leading ? "前置" : "后置"}字形映射，保留原字符顺序和字形编号。` });
  } catch (error) {
    if (!(error instanceof OFDSourceError)) throw error;
  }
}
