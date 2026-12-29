import type { MtefBytes } from "./bytes";
import type { MtefCharacterStyle } from "./types";

/** The named styles as an equation without recorded preferences draws them. */
const defaults: Readonly<Record<number, MtefCharacterStyle>> = {
  1: { role: "text", bold: false, italic: false },
  2: { role: "function", bold: false, italic: false },
  3: { role: "variable", bold: false, italic: true },
  4: { role: "variable", bold: false, italic: true },
  5: { role: "variable", bold: false, italic: false },
  6: { role: "symbol", bold: false, italic: false },
  7: { role: "variable", bold: true, italic: false },
  8: { role: "number", bold: false, italic: false },
  11: { role: "symbol", bold: false, italic: false },
  12: { role: "text", bold: false, italic: false },
  24: { role: "symbol", bold: false, italic: false }
};

/** Fonts and named styles defined ahead of the characters that use them. */
export class MtefStyles {
  /** Fonts by definition order in MathType 4 and later. */
  private readonly fonts: string[] = [];
  /** Author-chosen fonts by the number characters refer to. */
  private readonly chosen = new Map<number, MtefCharacterStyle>();
  /** Named styles whose font or slant the equation records. */
  private readonly named = new Map<number, MtefCharacterStyle>();

  /** @param name - Font of the next definition. */
  defineFont(name: string): void { this.fonts.push(name); }

  /**
   * Records an author-chosen font.
   * @param reference - Number that characters refer to.
   * @param font - Font name.
   * @param bold - Whether it is bold.
   * @param italic - Whether it is slanted.
   */
  choose(reference: number, font: string, bold: boolean, italic: boolean): void {
    this.chosen.set(reference, { role: "font", bold, italic, font });
  }

  /**
   * Records the next author-chosen font by its definition; references count definitions from one.
   * @param index - Font definition.
   * @param style - Bit 0 bold, bit 1 slanted.
   */
  chooseDefined(index: number, style: number): void {
    this.choose(this.chosen.size + 1, this.fonts[index - 1] ?? "", (style & 1) !== 0, (style & 2) !== 0);
  }

  /** @param bytes - Cursor at the style table of the preferences. */
  readNamed(bytes: MtefBytes): void {
    const count = bytes.u8();
    for (let typeface = 1; typeface <= count; typeface++) {
      if (bytes.unsigned() === 0) continue;
      const style = bytes.u8();
      const base = defaults[typeface];
      if (base !== undefined) this.named.set(typeface, { ...base, bold: (style & 1) !== 0, italic: (style & 2) !== 0 });
    }
  }

  /**
   * Resolves the style of one character.
   * @param typeface - Named style when positive, author-chosen font when negative.
   * @returns Style; an undefined reference follows the variable style.
   */
  resolve(typeface: number): MtefCharacterStyle {
    if (typeface < 0) return this.chosen.get(-typeface) ?? defaults[3]!;
    return this.named.get(typeface) ?? defaults[typeface] ?? defaults[3]!;
  }
}
