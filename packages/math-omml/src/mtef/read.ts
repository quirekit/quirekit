import { MtefBytes } from "./bytes";
import { readPreferences, readRecord, type MtefRecord } from "./records";
import { MtefStyles } from "./styles";
import { MtefProblem, type MtefCharacter, type MtefEquation, type MtefItem, type MtefLine, type MtefPile } from "./types";

/** Structures nested deeper than any equation an author can build are treated as damage. */
const depthLimit = 64;

/**
 * Reads the equation of an old equation object.
 * @param stream - Bytes of the object's `Equation Native` stream.
 * @returns Decoded equation.
 */
export function readEquation(stream: Uint8Array): MtefEquation {
  // The stream starts with a header that states its own length.
  const headerLength = stream.length >= 2 ? stream[0]! | stream[1]! << 8 : 0;
  if (headerLength < 2 || headerLength >= stream.length) throw new MtefProblem("damaged", "header");
  const bytes = new MtefBytes(stream.subarray(headerLength));
  const version = bytes.u8();
  if (version !== 3 && version !== 4 && version !== 5) throw new MtefProblem("version", String(version));
  bytes.skip(4);
  if (version === 5) {
    bytes.text();
    bytes.skip(1);
  }
  if (version === 5) return { generation: 5, body: new EquationReader(bytes, 5, false).body() };
  // Equation Editor closes the marks of a character twice, contrary to the published layout; the published form is the fallback.
  const start = bytes.mark();
  try {
    return { generation: 3, body: new EquationReader(bytes, 3, true).body() };
  } catch (error) {
    if (!(error instanceof MtefProblem) || error.code !== "damaged") throw error;
    bytes.restore(start);
    return { generation: 3, body: new EquationReader(bytes, 3, false).body() };
  }
}

/** Turns records into the equation tree; both record layouts arrive in the same form. */
class EquationReader {
  /** Fonts and styles defined so far. */
  private readonly styles = new MtefStyles();

  /**
   * @param bytes - Cursor after the version header.
   * @param generation - Record layout.
   * @param doubledEnd - Whether the marks of a character end with two end records.
   */
  constructor(private readonly bytes: MtefBytes, private readonly generation: 3 | 5, private readonly doubledEnd: boolean) {}

  /** @returns Top-level rows. */
  body(): MtefPile {
    const items = this.list(0);
    const pile = items.length === 1 && items[0]!.kind === "pile" ? items[0] : undefined;
    if (pile !== undefined) return pile;
    const rows = items.filter((item): item is MtefLine => item.kind === "line");
    if (rows.length === items.length) return { kind: "pile", align: 1, rows };
    throw new MtefProblem("damaged", "body");
  }

  /**
   * Reads records up to the end of the current list.
   * @param depth - Nesting depth.
   * @returns Content records; sizes and definitions only update the reading state.
   */
  private list(depth: number): (MtefItem | MtefLine)[] {
    if (depth > depthLimit) throw new MtefProblem("damaged", "depth");
    const items: (MtefItem | MtefLine)[] = [];
    // The outermost list may end with the stream instead of an end record.
    while (!(depth === 0 && this.bytes.done)) {
      const record = readRecord(this.bytes, this.generation, this.styles);
      if (record.kind === "end") break;
      const item = this.item(record, depth + 1);
      if (item !== undefined) items.push(item);
    }
    return items;
  }

  /**
   * Completes one record with the lists that follow it.
   * @param record - Record head.
   * @param depth - Depth of its content.
   * @returns Tree node, or undefined for a record without content.
   */
  private item(record: MtefRecord, depth: number): MtefItem | MtefLine | undefined {
    switch (record.kind) {
      case "line": return { kind: "line", absent: record.absent, items: record.absent ? [] : this.content(depth) };
      case "character": return { kind: "character", code: record.code, position: record.position, style: this.styles.resolve(record.typeface),
        marks: record.marked ? this.marks() : [] };
      case "template": {
        const content = this.list(depth);
        return { kind: "template", selector: record.selector, variation: record.variation,
          slots: slots(content), characters: content.filter((item): item is MtefCharacter => item.kind === "character") };
      }
      case "pile": return { kind: "pile", align: record.align, rows: slots(this.list(depth)) };
      case "matrix": {
        const cells = slots(this.list(depth));
        if (record.columns === 0 || cells.length !== record.rows * record.columns) throw new MtefProblem("damaged", "matrix");
        return { kind: "matrix", align: record.align, columns: record.columns, ruled: record.ruled, cells };
      }
      case "preferences": readPreferences(this.bytes, this.styles); return undefined;
      default: return undefined;
    }
  }

  /**
   * Reads the content of a line.
   * @param depth - Nesting depth.
   * @returns Items; a line directly inside a line adds its content in place.
   */
  private content(depth: number): MtefItem[] {
    return this.list(depth).flatMap(item => item.kind === "line" ? item.items : [item]);
  }

  /** @returns Marks attached to the character just read. */
  private marks(): number[] {
    const marks: number[] = [];
    for (;;) {
      const record = readRecord(this.bytes, this.generation, this.styles);
      if (record.kind === "mark") marks.push(record.mark);
      if (record.kind !== "end") continue;
      if (!this.doubledEnd) return marks;
      // A further mark may follow the first end record; otherwise the second one closes the list.
      if ((this.bytes.peek() ?? 0) === 0) {
        if (!this.bytes.done) this.bytes.skip(1);
        return marks;
      }
      if ((this.bytes.peek()! & 0x0f) !== 6) throw new MtefProblem("damaged", "mark");
    }
  }
}

/**
 * Selects the slots of a structure.
 * @param content - Everything recorded inside the structure.
 * @returns Lines in order; a pile that stands in for a slot becomes a line of its own.
 */
function slots(content: readonly (MtefItem | MtefLine)[]): MtefLine[] {
  return content.flatMap((item): MtefLine[] => item.kind === "line" ? [item]
    : item.kind === "character" ? [] : [{ kind: "line", absent: false, items: [item] }]);
}
