/**
 * Checks per-glyph hint programs, including retained components of compound glyphs.
 * Retained source glyph numbering lets the proof compare original and subset programs directly.
 * @param source - Original TrueType tables after validating the directory.
 * @param subset - Renumbering-disabled subset with required tables.
 */
export function verifyRetainedTrueTypeHinting(source: ReadonlyMap<string, Uint8Array>, subset: ReadonlyMap<string, Uint8Array>): void {
  const originals = glyphOffsets(source), retained = glyphOffsets(subset);
  if (retained.length > originals.length) throw new Error("字体子集改变了原字形编号范围。");
  const originalOutlines = source.get("glyf")!, subsetOutlines = subset.get("glyf")!;
  for (let id = 0; id + 1 < retained.length; id++) {
    const start = retained[id]!, end = retained[id + 1]!;
    if (start === end) continue;
    const after = glyphInstructions(subsetOutlines.subarray(start, end));
    const before = glyphInstructions(originalOutlines.subarray(originals[id]!, originals[id + 1]!));
    if (before.length !== after.length || before.some((byte, index) => byte !== after[index])) {
      throw new Error(`字体子集改变了字形 ${id} 的提示指令。`);
    }
  }
}

/** @param tables - One font's standard TrueType tables. @returns Validated offsets in glyph ID order. */
function glyphOffsets(tables: ReadonlyMap<string, Uint8Array>): readonly number[] {
  const head = tableView(tables.get("head")!), maxp = tableView(tables.get("maxp")!), loca = tableView(tables.get("loca")!);
  const length = tables.get("glyf")!.length, version = head.getInt16(50), count = maxp.getUint16(4) + 1;
  const stride = version === 0 ? 2 : 4;
  if (version !== 0 && version !== 1 || count * stride !== loca.byteLength) throw new Error("字体的 loca 索引无效。");
  const offsets: number[] = [];
  for (let index = 0; index < count; index++) {
    const offset = version === 0 ? 2 * loca.getUint16(index * stride) : loca.getUint32(index * stride);
    if (offset > length || offset < (offsets.at(-1) ?? 0)) throw new Error("字体字形位置越界。");
    offsets.push(offset);
  }
  return offsets;
}

/** @param glyph - Bounded glyf record. @returns Its exact instruction array, or an empty view. */
function glyphInstructions(glyph: Uint8Array): Uint8Array {
  if (!glyph.length) return glyph;
  const view = tableView(glyph), contours = view.getInt16(0);
  let lengthOffset = 10 + contours * 2;
  if (contours < 0) {
    // Component identifiers and argument lengths determine where compound glyph instructions begin.
    let flags: number;
    lengthOffset = 10;
    do {
      flags = view.getUint16(lengthOffset);
      lengthOffset += flags & 0x0001 ? 8 : 6;
      lengthOffset += flags & 0x0080 ? 8 : flags & 0x0040 ? 4 : flags & 0x0008 ? 2 : 0;
    } while (flags & 0x0020);
    if (!(flags & 0x0100)) {
      if (lengthOffset > glyph.length) throw new Error("TrueType 复合字形参数越界。");
      return glyph.subarray(0, 0);
    }
  }
  if (contours === 0 && lengthOffset === glyph.length) return glyph.subarray(0, 0);
  const start = lengthOffset + 2, end = start + view.getUint16(lengthOffset);
  if (end > glyph.length) throw new Error("TrueType 字形提示指令越界。");
  return glyph.subarray(start, end);
}

/** @param data - Bounded table payload. @returns Big-endian view for OpenType records. */
function tableView(data: Uint8Array): DataView { return new DataView(data.buffer, data.byteOffset, data.byteLength); }
