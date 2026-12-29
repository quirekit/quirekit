import { MtefProblem, type MtefCharacter } from "./types";

/** Spaces MathType keeps in its private range; the widths follow previews saved by Equation Editor. */
const spaces: Readonly<Record<number, string>> = {
  0xeb00: "", 0xeb01: "", 0xeb02: "\u2009", 0xeb03: "\u205f", 0xeb04: "\u2004", 0xeb05: "\u2003", 0xeb08: "\u200a",
  0xef00: "", 0xef01: "\u200a", 0xef02: "\u2009", 0xef03: "\u205f", 0xef04: "\u2004", 0xef05: "\u2003", 0xef08: "\u200a"
};

/** Characters written differently in Word formulas. */
const replacements: Readonly<Record<number, string>> = { 0x09: "\u2003", 0x2329: "\u27e8", 0x232a: "\u27e9" };

/** How a character takes part in the line around it. */
export type CharacterClass = "operand" | "relation" | "additive" | "multiplicative" | "punctuation" | "open" | "close" | "space";

/**
 * Finds the Unicode text of a character.
 * @param character - Recorded character.
 * @returns Text, empty for a space without width.
 */
export function characterText(character: MtefCharacter): string {
  const { code, position } = character;
  if (code === undefined) {
    // Only plain fonts place ASCII where Unicode does.
    if (position !== undefined && position >= 0x20 && position < 0x7f && character.style.role !== "symbol") return String.fromCharCode(position);
    throw new MtefProblem("character", `${character.style.font ?? character.style.role} ${position ?? "?"}`);
  }
  const text = spaces[code] ?? replacements[code];
  if (text !== undefined) return text;
  if (code < 0x20 || (code >= 0xd800 && code <= 0xf8ff) || code >= 0xfffe) {
    throw new MtefProblem("character", `U+${code.toString(16).toUpperCase().padStart(4, "0")}`);
  }
  // The keyboard hyphen is a minus sign everywhere except in words.
  return code === 0x2d && character.style.role !== "text" ? "\u2212" : String.fromCharCode(code);
}

/**
 * Classifies a character by its meaning in a formula.
 * @param text - Character.
 * @returns Class.
 */
export function classify(text: string): CharacterClass {
  if (/^\s*$/u.test(text)) return "space";
  if (/^[=<>\u2190-\u21ff\u2208-\u220d\u221d\u2223-\u2226\u2234-\u2237\u223c-\u228b\u228f-\u2292\u22a2-\u22b8\u22d6-\u22ed\u27f5-\u27ff]$/u.test(text)) return "relation";
  if (/^[+\-\u00b1\u2212\u2213\u2214]$/u.test(text)) return "additive";
  if (/^[*/\u00b7\u00d7\u00f7\u2215-\u2219\u2227-\u222a\u2293-\u22a1\u22c4-\u22c6]$/u.test(text)) return "multiplicative";
  if (/^[,;:.\u2026\u22ee-\u22f1\uff0c\u3002]$/u.test(text)) return "punctuation";
  if (/^[([{\u27e8]$/u.test(text)) return "open";
  if (/^[)\]}\u27e9]$/u.test(text)) return "close";
  return "operand";
}
