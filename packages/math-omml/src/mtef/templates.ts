import type { MtefTemplate } from "./types";

/** Structure shared by both numbering generations. */
export type Structure =
  | { readonly kind: "fence"; readonly open: string; readonly close: string }
  | { readonly kind: "root" | "scripts" | "limit" | "bra-ket" | "long-division" | "corner" }
  | { readonly kind: "leading-scripts" }
  | { readonly kind: "fraction"; readonly type?: "skw" | "lin" | undefined }
  | { readonly kind: "bar"; readonly side: "above" | "below"; readonly double: boolean }
  | { readonly kind: "arrow"; readonly character: string; readonly bottomOnly: boolean }
  | { readonly kind: "operator"; readonly character: string | undefined; readonly stacked: boolean }
  | { readonly kind: "brace"; readonly character: string; readonly side: "above" | "below" }
  | { readonly kind: "over"; readonly accent: string; readonly wide: string }
  | { readonly kind: "under"; readonly wide: string }
  | { readonly kind: "strike"; readonly horizontal: boolean; readonly rising: boolean; readonly falling: boolean }
  | { readonly kind: "box"; readonly left: boolean; readonly right: boolean; readonly top: boolean; readonly bottom: boolean };

/** Bracket pairs by structure number, common to both generations. */
const fences: readonly (readonly [string, string])[] = [
  ["\u27e8", "\u27e9"], ["(", ")"], ["{", "}"], ["[", "]"], ["|", "|"], ["\u2016", "\u2016"], ["\u230a", "\u230b"], ["\u2308", "\u2309"]
];

/** Mixed brackets of Equation Editor, numbered from 8. */
const mixedFences: readonly (readonly [string, string])[] = [["[", "["], ["]", "]"], ["]", "["], ["[", ")"], ["(", "]"]];

/** Summation-like operators in the order both generations number them. */
const operators = ["\u2211", "\u220f", "\u2210", "\u22c3", "\u22c2"];

/** Integrals by count, plain and closed. */
const integrals = [["\u222b", "\u222e"], ["\u222c", "\u222f"], ["\u222d", "\u2230"]] as const;

/** Arrows pointing left, right and both ways: over content, stretching, below content. */
const arrows = { left: ["\u20d6", "\u2190"], right: ["\u20d7", "\u2192"], both: ["\u20e1", "\u2194"] } as const;

/**
 * Interprets the structure number and variant.
 * @param template - Recorded structure.
 * @param generation - Numbering in use.
 * @returns Structure, or undefined for an undocumented number.
 */
export function interpret(template: MtefTemplate, generation: 3 | 5): Structure | undefined {
  return generation === 5 ? interpretMathType(template) : interpretEquationEditor(template);
}

/**
 * Interprets the numbering of Equation Editor 3 and MathType 3.5.
 * @param template - Recorded structure.
 * @returns Structure.
 */
function interpretEquationEditor({ selector, variation }: MtefTemplate): Structure | undefined {
  if (selector <= 12) {
    const [open, close] = (fences[selector] ?? mixedFences[selector - 8])!;
    return { kind: "fence", open: variation === 2 ? "" : open, close: variation === 1 ? "" : close };
  }
  if (selector >= 21 && selector <= 26) {
    // The closed forms follow the open ones; the last three numbers put the limits above and below.
    const stacked = selector >= 24, count = (selector - 21) % 3;
    const closed = selector === 21 ? variation >= 3 : selector === 24 ? variation === 2 : stacked ? variation === 0 : variation >= 2;
    return { kind: "operator", character: integrals[count]![closed ? 1 : 0], stacked };
  }
  if (selector >= 29 && selector <= 38) return { kind: "operator", character: operators[(selector - 29) >> 1], stacked: selector % 2 === 1 };
  switch (selector) {
    case 13: return { kind: "root" };
    case 14: return { kind: "fraction" };
    case 15: return { kind: "scripts" };
    case 16: return { kind: "bar", side: "below", double: variation === 1 };
    case 17: return { kind: "bar", side: "above", double: variation === 1 };
    case 18: return { kind: "arrow", character: "\u2190", bottomOnly: variation === 1 };
    case 19: return { kind: "arrow", character: "\u2192", bottomOnly: variation === 1 };
    case 20: return { kind: "arrow", character: "\u2194", bottomOnly: variation === 1 };
    case 27: return { kind: "brace", character: "\u23de", side: "above" };
    case 28: return { kind: "brace", character: "\u23df", side: "below" };
    case 39: return { kind: "limit" };
    case 40: return { kind: "long-division" };
    case 41: return { kind: "fraction", type: variation === 1 ? "lin" : "skw" };
    case 42: return { kind: "operator", character: undefined, stacked: false };
    case 43: return { kind: "operator", character: undefined, stacked: true };
    case 44: return { kind: "leading-scripts" };
    case 45: return { kind: "bra-ket" };
    case 46: return { kind: "under", wide: arrow(variation)[1] };
    case 47: return { kind: "over", accent: arrow(variation)[0], wide: arrow(variation)[1] };
    case 48: return { kind: "over", accent: "\u0311", wide: "\u23dc" };
    default: return undefined;
  }
}

/** @param variation - 0 left, 1 right, 2 both. @returns Arrow forms. */
function arrow(variation: number): readonly [string, string] {
  return variation === 0 ? arrows.left : variation === 1 ? arrows.right : arrows.both;
}

/**
 * Interprets the numbering of MathType 4 and later, whose variants are bit sets.
 * @param template - Recorded structure.
 * @returns Structure.
 */
function interpretMathType({ selector, variation }: MtefTemplate): Structure | undefined {
  const has = (bit: number): boolean => (variation & bit) !== 0;
  if (selector <= 8) {
    const [open, close] = fences[selector] ?? ["\u27e6", "\u27e7"];
    return { kind: "fence", open: has(1) ? open : "", close: has(2) ? close : "" };
  }
  if (selector >= 16 && selector <= 20) return { kind: "operator", character: operators[selector - 16], stacked: has(0x40) };
  switch (selector) {
    case 9: return { kind: "fence", open: "()[]"[variation & 3]!, close: "()[]"[variation >> 4 & 3]! };
    case 10: return { kind: "root" };
    case 11: return { kind: "fraction", type: has(2) ? has(4) ? "lin" : "skw" : undefined };
    case 12: return { kind: "bar", side: "below", double: has(1) };
    case 13: return { kind: "bar", side: "above", double: has(1) };
    case 14: return { kind: "arrow", character: has(2) ? "\u21cc" : has(1) ? "\u21c4" : has(0x10) ? has(0x20) ? "\u2194" : "\u2190" : "\u2192", bottomOnly: has(8) && !has(4) };
    case 15: {
      const count = variation & 3, loop = variation >> 2 & 3;
      const oriented = count === 1 ? ["\u2232", "\u2233"][loop - 2] : undefined;
      return { kind: "operator", character: oriented ?? integrals[Math.max(count, 1) - 1]![loop === 0 ? 0 : 1], stacked: has(0x40) };
    }
    case 21: return { kind: "operator", character: undefined, stacked: false };
    case 22: return { kind: "operator", character: undefined, stacked: true };
    case 23: return { kind: "limit" };
    case 24: return has(1) ? { kind: "brace", character: "\u23de", side: "above" } : { kind: "brace", character: "\u23df", side: "below" };
    case 25: return has(1) ? { kind: "brace", character: "\u23b4", side: "above" } : { kind: "brace", character: "\u23b5", side: "below" };
    case 26: return { kind: "long-division" };
    case 27: case 28: case 29: return { kind: has(1) ? "leading-scripts" : "scripts" };
    case 30: return { kind: "bra-ket" };
    case 31: {
      const direction = has(1) ? has(2) ? "both" : "left" : "right";
      const [accent, wide] = has(8) && direction !== "both" ? direction === "left" ? ["\u20d0", "\u21bc"] as const : ["\u20d1", "\u21c0"] as const : arrows[direction];
      return has(4) ? { kind: "under", wide } : { kind: "over", accent, wide };
    }
    case 32: return { kind: "over", accent: "\u0303", wide: "" };
    case 33: return { kind: "over", accent: "\u0302", wide: "" };
    case 34: return { kind: "over", accent: "\u0311", wide: "\u23dc" };
    case 35: return { kind: "corner" };
    case 36: return { kind: "strike", horizontal: has(1), rising: has(2), falling: has(4) };
    case 37: return { kind: "box", left: has(2), right: has(4), top: has(8), bottom: has(0x10) };
    default: return undefined;
  }
}
