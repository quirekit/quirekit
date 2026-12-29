import { view } from "../truetype/repack";

/** @param data - CFF1 table.
 * @param start - Offset of a single-entry INDEX.
 * @returns First and past-the-end offsets for that entry.
 */
function indexSpan(data: DataView, start: number): [number, number] {
  const width = data.getUint8(start + 2);
  if (data.getUint16(start) !== 1 || width < 1 || width > 4) throw new Error("Invalid CFF1 INDEX.");
  const body = start + 3 + width * 2;
  let first = 0, end = 0;
  for (let i = start + 3; i < start + 3 + width; i++) {
    first = first * 256 + data.getUint8(i);
    end = end * 256 + data.getUint8(i + width);
  }
  if (first !== 1 || end <= first || body + end - 1 > data.byteLength) throw new Error("Invalid CFF1 offsets.");
  return [body, body + end - 1];
}

/**
 * Walk the Top DICT of a known Adobe-Identity CFF1 program. The charset may move when subsetting.
 * @param data - Table from one catalog face or its newly created subset.
 * @returns Table-relative offset of the custom charset.
 */
function charsetOffset(data: DataView): number {
  if (data.getUint8(0) !== 1) throw new Error("Expected a CFF1 font.");
  const [, nameEnd] = indexSpan(data, data.getUint8(2));
  const [start, end] = indexSpan(data, nameEnd);
  let operand = 0;
  for (let i = start; i < end;) {
    const code = data.getUint8(i++);
    if (code === 15 && operand > 2 && operand < data.byteLength) return operand;
    if (code === 28) { operand = data.getInt16(i); i += 2; }
    else if (code === 29) { operand = data.getInt32(i); i += 4; }
    else if (code === 30) {
      // Real operands terminate at the first F nibble. An offset is always an integer.
      operand = 0;
      while (i < end) {
        const pair = data.getUint8(i++);
        if ((pair & 15) === 15 || pair >= 240) break;
      }
    } else if (code >= 32 && code <= 246) operand = code - 139;
    else if (code >= 247 && code <= 250) operand = (code - 247) * 256 + data.getUint8(i++) + 108;
    else if (code >= 251 && code <= 254) operand = -(code - 251) * 256 - data.getUint8(i++) - 108;
    else { if (code === 12) i++; operand = 0; }
  }
  throw new Error("Missing CFF1 charset in catalog font.");
}

/**
 * Replace the CID sequence only. All offsets into CharStrings, FDSelect and subroutines stay fixed.
 * @param table - Original CFF1 table.
 * @param count - Number of glyphs including the implicit .notdef at index zero.
 * @returns A private table with one contiguous range or the single-glyph equivalent.
 */
export function identityCharset(table: Uint8Array, count: number): Uint8Array {
  if (count <= 1) return table;
  const data = view(table), start = charsetOffset(data), format = data.getUint8(start);
  let end = start + 1;
  if (format === 0) end += 2 * (count - 1);
  else {
    if (format !== 1 && format !== 2) throw new Error("Unexpected CFF1 charset format.");
    let covered = 1;
    while (covered < count) {
      covered += 1 + (format === 1 ? data.getUint8(end + 2) : data.getUint16(end + 2));
      end += 2 + format;
    }
    if (covered !== count) throw new Error("CFF1 charset length disagrees with maxp.");
  }

  const size = count === 2 ? 3 : count <= 257 ? 4 : 5;
  if (end > table.length || start + size > end) throw new Error("Invalid CFF1 charset extent.");
  const copy = Uint8Array.from(table);
  copy.fill(0, start, end);
  copy[start] = size - 3;
  view(copy).setUint16(start + 1, 1);
  if (size === 4) copy[start + 3] = count - 2;
  if (size === 5) view(copy).setUint16(start + 3, count - 2);
  return copy;
}
