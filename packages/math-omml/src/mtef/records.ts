import type { MtefBytes } from "./bytes";
import type { MtefStyles } from "./styles";
import { MtefProblem } from "./types";

/** Head of one record with everything stored before its nested list. */
export type MtefRecord =
  | { readonly kind: "end" | "ignored" | "preferences" }
  | { readonly kind: "line"; readonly absent: boolean }
  | { readonly kind: "character"; readonly typeface: number; readonly code: number | undefined; readonly position: number | undefined; readonly marked: boolean }
  | { readonly kind: "template"; readonly selector: number; readonly variation: number }
  | { readonly kind: "pile"; readonly align: number }
  | { readonly kind: "matrix"; readonly align: number; readonly rows: number; readonly columns: number; readonly ruled: boolean }
  | { readonly kind: "mark"; readonly mark: number };

/** Option bits, numbered as MathType 4 and later store them. */
const option = { absent: 0x01, marked: 0x01, ruler: 0x02, spacing: 0x04, position8: 0x04, nudge: 0x08, position16: 0x10, noCode: 0x20 };

/** Record without content for the converter. */
const ignored: MtefRecord = { kind: "ignored" };

/**
 * Reads one record head.
 * @param bytes - Cursor at the record.
 * @param generation - Record layout.
 * @param styles - Receives font definitions.
 * @returns Record head.
 */
export function readRecord(bytes: MtefBytes, generation: 3 | 5, styles: MtefStyles): MtefRecord {
  const tag = bytes.u8();
  // The older layout keeps the options in the upper half of the tag.
  const type = generation === 5 ? tag : tag & 0x0f;
  if (type === 0) return { kind: "end" };
  if (type >= 9 && type <= 14) {
    if (type === 9) skipSize(bytes);
    return ignored;
  }
  if (type === 7) return skipRuler(bytes);
  if (generation === 5 && type >= 8) return readDefinition(bytes, type, styles);
  const options = generation === 5 ? bytes.u8() : tag >> 4;
  if (type === 8) {
    const reference = bytes.u8(), style = bytes.u8();
    styles.choose(reference, bytes.text(), (style & 1) !== 0, (style & 2) !== 0);
    return ignored;
  }
  if ((options & option.nudge) !== 0) skipNudge(bytes);
  switch (type) {
    case 1: {
      if ((options & option.spacing) !== 0) bytes.skip(2);
      if ((options & option.ruler) !== 0) readRuler(bytes);
      return { kind: "line", absent: (options & option.absent) !== 0 };
    }
    case 2: return generation === 5 ? readCharacter(bytes, options)
      : { kind: "character", typeface: bytes.u8() - 128, code: bytes.u16(), position: undefined, marked: (options & 0x02) !== 0 };
    case 3: {
      const selector = bytes.u8(), low = bytes.u8();
      const variation = generation === 5 && (low & 0x80) !== 0 ? low & 0x7f | bytes.u8() << 8 : low;
      bytes.skip(1);
      return { kind: "template", selector, variation };
    }
    case 4: {
      const align = bytes.u8();
      bytes.skip(1);
      if ((options & option.ruler) !== 0) readRuler(bytes);
      return { kind: "pile", align };
    }
    case 5: return readMatrix(bytes);
    case 6: return { kind: "mark", mark: bytes.u8() };
    default: throw new MtefProblem("damaged", `record ${type}`);
  }
}

/**
 * Reads a character of MathType 4 and later.
 * @param bytes - Cursor after the options.
 * @param options - Option bits.
 * @returns Character record.
 */
function readCharacter(bytes: MtefBytes, options: number): MtefRecord {
  const typeface = bytes.signed();
  const code = (options & option.noCode) === 0 ? bytes.u16() : undefined;
  const position = (options & option.position8) !== 0 ? bytes.u8() : (options & option.position16) !== 0 ? bytes.u16() : undefined;
  return { kind: "character", typeface, code, position, marked: (options & option.marked) !== 0 };
}

/**
 * Reads the size and ruling of a matrix.
 * @param bytes - Cursor after the options.
 * @returns Matrix record.
 */
function readMatrix(bytes: MtefBytes): MtefRecord {
  bytes.skip(1);
  const align = bytes.u8();
  bytes.skip(1);
  const rows = bytes.u8(), columns = bytes.u8();
  let ruled = false;
  // One two-bit line style for every edge, including both outer ones.
  for (const edges of [rows + 1, columns + 1]) for (let read = 0; read < edges; read += 4) ruled = bytes.u8() !== 0 || ruled;
  return { kind: "matrix", align, rows, columns, ruled };
}

/**
 * Reads the definitions that only MathType 4 and later write.
 * @param bytes - Cursor after the record type.
 * @param type - Record type.
 * @param styles - Receives fonts.
 * @returns Record head.
 */
function readDefinition(bytes: MtefBytes, type: number, styles: MtefStyles): MtefRecord {
  switch (type) {
    case 8: styles.chooseDefined(bytes.unsigned(), bytes.u8()); return ignored;
    case 15: bytes.unsigned(); return ignored;
    case 16: {
      const options = bytes.u8();
      bytes.skip((options & 1) !== 0 ? 8 : 6);
      if ((options & 4) !== 0) bytes.text();
      return ignored;
    }
    case 17: bytes.unsigned(); styles.defineFont(bytes.text()); return ignored;
    case 18: return { kind: "preferences" };
    case 19: bytes.text(); return ignored;
    default:
      // Record types from 100 on state their length so that older readers can pass over them.
      if (type < 100) throw new MtefProblem("damaged", `record ${type}`);
      bytes.skip(bytes.unsigned());
      return ignored;
  }
}

/**
 * Reads the sizes, spacing and named styles stored with an equation.
 * @param bytes - Cursor after the record type.
 * @param styles - Receives the named styles.
 */
export function readPreferences(bytes: MtefBytes, styles: MtefStyles): void {
  bytes.skip(1);
  for (let table = 0; table < 2; table++) {
    // Each length is a run of half bytes closed by 15; the table is padded to a whole byte.
    for (let remaining = bytes.u8(); remaining > 0;) {
      const pair = bytes.u8();
      if (pair >> 4 === 15) remaining--;
      if (remaining > 0 && (pair & 15) === 15) remaining--;
    }
  }
  styles.readNamed(bytes);
}

/** @param bytes - Cursor after the record type of an explicit size. */
function skipSize(bytes: MtefBytes): void {
  const kind = bytes.u8();
  bytes.skip(kind === 101 ? 2 : kind === 100 ? 3 : 1);
}

/** @param bytes - Cursor at the offsets of a nudged record. */
function skipNudge(bytes: MtefBytes): void {
  const x = bytes.u8(), y = bytes.u8();
  if (x === 128 && y === 128) bytes.skip(4);
}

/** @param bytes - Cursor at a complete ruler record. */
function readRuler(bytes: MtefBytes): void {
  if ((bytes.u8() & 0x0f) !== 7) throw new MtefProblem("damaged", "ruler");
  skipRuler(bytes);
}

/** @param bytes - Cursor at the stops of a ruler. @returns Record without content. */
function skipRuler(bytes: MtefBytes): MtefRecord {
  bytes.skip(bytes.u8() * 3);
  return ignored;
}
