import type { OmmlElement, OmmlNode, OmmlRunStyle } from "../types";
import { element, properties, property, run } from "../xml/build";
import { nothing, operand, settle, write, type Atom } from "./atoms";
import { characterText, classify } from "./characters";
import { addMark } from "./marks";
import { applyTemplate } from "./structures";
import { MtefProblem, type LegacyEquationProblem, type MtefCharacter, type MtefCharacterStyle, type MtefItem, type MtefLine, type MtefMatrix, type MtefPile } from "./types";

/** Names Equation Editor recognizes as functions. */
const functionNames = new Set(("arccos arcsin arctan arg cos cosh cot coth csc deg det dim exp gcd hom inf Im ker lg lim liminf limsup ln log "
  + "max min Pr Re sec sech csch sin sinh sup tan tanh").split(" "));

/** Marks an alignment point of an equation array. */
const alignment = run("&");

/** Converts lines; problems are collected so that one pass reports all of them. */
export class LineConverter {
  /** Unsupported parts found so far. */
  readonly problems: LegacyEquationProblem[] = [];

  /** @param generation - Structure numbering in use. */
  constructor(readonly generation: 3 | 5) {}

  /**
   * Converts one line.
   * @param line - Slot or row.
   * @returns Formula content.
   */
  line(line: MtefLine | undefined): OmmlNode[] {
    return line === undefined ? [] : write(this.atoms(line));
  }

  /**
   * Converts one line to matched atoms.
   * @param line - Slot or row.
   * @returns Atoms.
   */
  atoms(line: MtefLine): Atom[] {
    const atoms: Atom[] = [];
    for (let index = 0; index < line.items.length;) {
      const word = readWord(line.items, index);
      if (word !== undefined) {
        this.guard(() => { atoms.push(...this.word(word)); });
        index += word.length;
        continue;
      }
      this.guard(() => { this.item(line.items[index]!, atoms); });
      index++;
    }
    return settle(atoms);
  }

  /**
   * Runs one step and records what it cannot convert.
   * @param step - Conversion step.
   */
  private guard(step: () => void): void {
    try { step(); } catch (error) {
      if (!(error instanceof MtefProblem)) throw error;
      this.problems.push({ code: error.code, detail: error.detail });
    }
  }

  /**
   * Converts characters that belong together: a number, a function name or a stretch of text.
   * @param word - Characters of one role without marks.
   * @returns Atoms.
   */
  private word(word: readonly MtefCharacter[]): Atom[] {
    const { style } = word[0]!, value = word.map(characterText).join("");
    if (style.role === "text") {
      // Only the last word can be the base of a script that follows.
      const split = value.search(/\S+$/u);
      const text = { nor: /[\p{L}\s&#]/u.test(value) ? true : undefined, sty: /[\p{L}\s&#]/u.test(value) ? undefined : "p" } satisfies OmmlRunStyle;
      if (split < 0) return [{ kind: "space", text: { value, style: text } }];
      if (value.length === 1) return [{ kind: classify(value), text: { value, style: text } }];
      return [...(split > 0 ? [{ kind: "operand", text: { value: value.slice(0, split), style: text } } as const] : []),
        { kind: "operand", text: { value: value.slice(split), style: text } }];
    }
    return [{ kind: style.role === "function" && functionNames.has(value) ? "function" : "operand", text: { value, style: runStyle(style, value) } }];
  }

  /**
   * Converts a single item.
   * @param item - Character with its own meaning, or a structure.
   * @param atoms - Line so far, whose last atom may become a base.
   */
  private item(item: MtefItem, atoms: Atom[]): void {
    switch (item.kind) {
      case "character": {
        const value = characterText(item);
        if (value === "") return;
        const kind = classify(value);
        let atom: Atom = { kind, text: { value, style: kind === "space" && item.style.role === "text" ? { nor: true } : runStyle(item.style, value) } };
        for (const mark of item.marks) atom = addMark(atom, mark);
        atoms.push(atom);
        return;
      }
      case "template": applyTemplate(this, item, atoms); return;
      case "pile": atoms.push(operand([this.pile(item)])); return;
      case "matrix": atoms.push(operand([this.matrix(item)])); return;
    }
  }

  /**
   * Converts stacked lines; alignment points reproduce the alignment of the rows.
   * @param pile - Stacked lines.
   * @returns `m:eqArr`.
   */
  pile(pile: MtefPile): OmmlElement {
    const rows = pile.rows.map((row) => {
      const atoms = this.atoms(row), content = write(atoms);
      if (content.length === 0) return [nothing];
      if (pile.align === 1) return [alignment, ...content];
      if (pile.align === 3) return [...content, alignment];
      if (pile.align !== 4 && pile.align !== 5) return content;
      const at = atoms.findIndex(atom => pile.align === 4 ? atom.kind === "relation" : atom.text?.value === ".");
      return at < 0 ? [...content, alignment] : [...write(atoms.slice(0, at)), alignment, ...write(atoms.slice(at))];
    });
    return element("m:eqArr", [properties("m:eqArrPr"), ...rows.map(row => element("m:e", row))]);
  }

  /**
   * Converts a matrix.
   * @param matrix - Cells and alignment.
   * @returns `m:m`.
   */
  private matrix(matrix: MtefMatrix): OmmlElement {
    if (matrix.ruled) throw new MtefProblem("matrix-lines");
    const align = matrix.align === 0 ? "left" : matrix.align === 2 ? "right" : "center";
    const cells = matrix.cells.map(cell => element("m:e", this.line(cell)));
    const rows = Array.from({ length: cells.length / matrix.columns }, (_, row) => element("m:mr", cells.slice(row * matrix.columns, (row + 1) * matrix.columns)));
    return element("m:m", [properties("m:mPr", property("m:plcHide", "1"), element("m:mcs", [element("m:mc", [
      element("m:mcPr", [property("m:count", String(matrix.columns)), property("m:mcJc", align)])])])), ...rows]);
  }
}

/**
 * Finds characters that form one number, name or stretch of text.
 * @param items - Line content.
 * @param start - First character.
 * @returns Characters, or undefined when the item stands alone.
 */
function readWord(items: readonly MtefItem[], start: number): readonly MtefCharacter[] | undefined {
  const first = items[start]!;
  if (!belongs(first)) return undefined;
  let end = start + 1;
  while (end < items.length && belongs(items[end]!) && sameWord(first, items[end] as MtefCharacter)) end++;
  return items.slice(start, end) as MtefCharacter[];
}

/**
 * Checks whether an item can be part of a longer word.
 * @param item - Line item.
 * @returns Whether it is an unmarked digit, letter of a name, or text character.
 */
function belongs(item: MtefItem): item is MtefCharacter {
  if (item.kind !== "character" || item.marks.length > 0 || item.code === undefined || item.code >= 0xe000 && item.code < 0xf900) return false;
  const value = String.fromCharCode(item.code);
  return item.style.role === "text" || (/^[0-9]$/u.test(value) || item.style.role === "function" && /^[A-Za-z]$/u.test(value));
}

/**
 * Checks whether two word characters belong to one word.
 * @param first - First character of the word.
 * @param next - Later character.
 * @returns Whether role, style and character type agree.
 */
function sameWord(first: MtefCharacter, next: MtefCharacter): boolean {
  const { style } = first;
  return style.role === next.style.role && style.bold === next.style.bold && style.italic === next.style.italic
    && (style.role === "text" || /\d/u.test(String.fromCharCode(first.code!)) === /\d/u.test(String.fromCharCode(next.code!)));
}

/**
 * Chooses the run properties of a character.
 * @param style - Recorded style.
 * @param value - Text.
 * @returns Properties; Word's own slant rules apply when they already give the same look.
 */
function runStyle(style: MtefCharacterStyle, value: string): OmmlRunStyle {
  if (value === "&" || value === "#") return { nor: true };
  if (style.bold) return { sty: style.italic ? "bi" : "b" };
  if (!/\p{L}/u.test(value)) return {};
  return style.italic ? {} : { sty: "p" };
}
