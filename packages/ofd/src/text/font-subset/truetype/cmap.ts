import { view } from "./repack";

/**
 * Build a Unicode cmap for this document's explicit, bijective glyph choices only.
 * @param points - All scalars used across the physical program.
 * @param ids - All addressed glyphs in the original numbering.
 * @param pairs - Fully explicit CGTransform assignments, absent if any use was ambiguous.
 * @param count - Number of glyphs in maxp.
 * @returns Windows Unicode BMP and, when needed, full-repertoire subtables.
 */
export function explicitCmap(points: ReadonlySet<number>, ids: ReadonlySet<number>,
  pairs: ReadonlyMap<number, number> | undefined, count: number): Uint8Array {
  const ambiguous = "缺少 cmap，须由全部用字的 CGTransform 逐字证明一一对应的字形。";
  if (!pairs?.size || pairs.size !== points.size || pairs.size !== ids.size || pairs.size >= count) throw new Error(ambiguous);
  const seen = new Set<number>();
  for (const [point, id] of pairs) {
    if (!Number.isInteger(point) || point < 0 || point > 0x10ffff || (point >= 0xd800 && point <= 0xdfff)
      || point === 0xffff || !points.has(point) || !Number.isInteger(id) || id <= 0 || id >= count
      || seen.has(id) || !ids.has(id)) throw new Error(ambiguous);
    seen.add(id);
  }

  // Format 4 uses 16-bit offsets. Compress consecutive characters only when the
  // source glyph IDs advance in the same order. Format 12 includes the entire BMP too.
  const runs: { start: number; end: number; glyph: number }[] = [];
  for (const point of [...points].sort((a, b) => a - b)) {
    const glyph = pairs.get(point)!, last = runs.at(-1);
    if (last && last.end + 1 === point && last.glyph + point - last.start === glyph) last.end = point;
    else runs.push({ start: point, end: point, glyph });
  }
  const bmp = runs.filter(run => run.end < 0xffff);
  const full = bmp.length !== runs.length;
  const segments = bmp.length + 1, length = 16 + segments * 8;
  if (length > 0xffff) throw new Error("显式字形映射超过 cmap 格式 4 的容量。");
  const start = full ? 20 : 12, extended = full ? 16 + 12 * runs.length : 0;
  const result = new Uint8Array(start + length + extended), directory = view(result);
  directory.setUint16(2, full ? 2 : 1);
  directory.setUint16(4, 3);
  directory.setUint16(6, 1);
  directory.setUint32(8, start);

  const table = view(result.subarray(start, start + length));
  const selector = Math.floor(Math.log2(segments)), search = 2 * (2 ** selector);
  table.setUint16(0, 4);
  table.setUint16(2, length);
  table.setUint16(6, 2 * segments);
  table.setUint16(8, search);
  table.setUint16(10, selector);
  table.setUint16(12, 2 * segments - search);
  // idRangeOffset stays zero for delta-only segments. The sentinel maps to .notdef.
  bmp.push({ start: 0xffff, end: 0xffff, glyph: 0 });
  bmp.forEach((run, index) => {
    table.setUint16(14 + 2 * index, run.end);
    table.setUint16(16 + 2 * (segments + index), run.start);
    table.setUint16(16 + 2 * (2 * segments + index), (run.glyph - run.start) & 0xffff);
  });
  if (full) {
    directory.setUint16(12, 3);
    directory.setUint16(14, 10);
    directory.setUint32(16, start + length);
    const wide = view(result.subarray(start + length));
    wide.setUint16(0, 12);
    wide.setUint32(4, extended);
    wide.setUint32(12, runs.length);
    runs.forEach((run, index) => {
      wide.setUint32(16 + 12 * index, run.start);
      wide.setUint32(20 + 12 * index, run.end);
      wide.setUint32(24 + 12 * index, run.glyph);
    });
  }
  return result;
}
