import type { TextFontSlot } from "./types";

const eastAsianRanges: readonly (readonly [number, number])[] = [
  [0x1100, 0x11ff], [0x2e80, 0x4dbf], [0x4e00, 0x9fff], [0xa000, 0xa4cf], [0xac00, 0xd7af], [0xf900, 0xfaff],
  [0xfe30, 0xfe6f], [0xff00, 0xffef], [0x1aff0, 0x1b2ff], [0x1f200, 0x1f2ff], [0x20000, 0x323af]
];
const complexScriptPattern = /[\p{Script=Arabic}\p{Script=Hebrew}\p{Script=Syriac}\p{Script=Thaana}\p{Script=Nko}\p{Script=Samaritan}\p{Script=Mandaic}\p{Script=Devanagari}\p{Script=Bengali}\p{Script=Gurmukhi}\p{Script=Gujarati}\p{Script=Oriya}\p{Script=Tamil}\p{Script=Telugu}\p{Script=Kannada}\p{Script=Malayalam}\p{Script=Sinhala}\p{Script=Thai}\p{Script=Lao}\p{Script=Tibetan}\p{Script=Khmer}\p{Script=Myanmar}]/u;

/** Classifies a Unicode scalar independently from font coverage and document-specific hints.
 * @param character - Scalar text, including supplementary-plane characters.
 * @returns Neutral font slot; Latin includes ordinary spaces, East Asian includes full-width punctuation. */
export function classifyTextFontSlot(character: string): TextFontSlot {
  const codePoint = character.codePointAt(0);
  if (codePoint === undefined) return "latin";
  if (complexScriptPattern.test(character)) return "complexScript";
  return eastAsianRanges.some(([from, to]) => codePoint >= from && codePoint <= to) ? "eastAsia" : "latin";
}

/** Identifies scalars that retain the preceding base character's font slot.
 * @param character - Scalar text. @returns Whether a prior slot should be retained when available. */
export function isTextFontContinuation(character: string): boolean {
  return /[\p{Mark}\u200c\u200d\ufe00-\ufe0f]/u.test(character);
}
