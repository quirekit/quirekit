import type { OmmlElement, OmmlNode, OmmlRunStyle } from "../types";
import { element, properties, property, run } from "../xml/build";
import { flag, operand, write, type Atom } from "./atoms";
import { MtefProblem } from "./types";

/** Marks above a character, by record number. */
const above: Readonly<Record<number, string>> = {
  2: "\u0307", 3: "\u0308", 4: "\u20db", 8: "\u0303", 9: "\u0302", 11: "\u20d7", 12: "\u20d6", 13: "\u20e1", 14: "\u20d1", 15: "\u20d0",
  17: "\u0305", 19: "\u0311", 20: "\u0306", 24: "\u20dc"
};

/** Primes, by record number. */
const primes: Readonly<Record<number, string>> = { 5: "\u2032", 6: "\u2033", 18: "\u2034" };

/** Stretching characters below a character. */
const below: Readonly<Record<number, string>> = { 31: "\u23dc", 32: "\u23dd", 33: "\u2192", 34: "\u2190", 35: "\u2194", 36: "\u21c0", 37: "\u21bc" };

/** Small signs below a character, for which Word has no accent of its own. */
const signs: Readonly<Record<number, string>> = { 25: ".", 26: "\u2025", 27: "\u2026", 28: "\u2026.", 30: "~" };

/** Lines through a structure. */
export interface Strikes {
  /** Horizontal line at mid height. */
  readonly horizontal?: boolean;
  /** Line rising to the right. */
  readonly rising?: boolean;
  /** Line falling to the right. */
  readonly falling?: boolean;
}

/** Edges of a box that are drawn. */
export interface Edges {
  /** Upper edge. */
  readonly top?: boolean;
  /** Lower edge. */
  readonly bottom?: boolean;
  /** Left edge. */
  readonly left?: boolean;
  /** Right edge. */
  readonly right?: boolean;
}

/**
 * Adds one mark to a character.
 * @param atom - Character with the marks inside this one.
 * @param mark - Record number of the mark.
 * @returns Marked atom.
 */
export function addMark(atom: Atom, mark: number): Atom {
  const accent = above[mark];
  if (accent !== undefined) return { ...operand([element("m:acc", [properties("m:accPr", property("m:chr", accent)), element("m:e", write([atom]))])]), kind: atom.kind };
  const prime = primes[mark];
  if (prime !== undefined) {
    const base = atom.primed?.base ?? atom, all = (atom.primed?.primes ?? "") + prime;
    return { ...operand([element("m:sSup", [properties("m:sSupPr"), element("m:e", write([base])), element("m:sup", [run(all)])])]), primed: { base, primes: all } };
  }
  const stretched = below[mark];
  if (stretched !== undefined) return operand([group(write([atom]), stretched, "below")]);
  const sign = signs[mark];
  if (sign !== undefined) return operand([element("m:limLow", [properties("m:limLowPr"), element("m:e", write([atom])), element("m:lim", [run(sign)])])]);
  switch (mark) {
    case 7: return operand([element("m:sPre", [properties("m:sPrePr"), element("m:sub", [run("\u200b")]), element("m:sup", [run("\u2035")]), element("m:e", write([atom]))])]);
    case 10: return negate(atom);
    case 16: return atom.text?.value === "h" ? { ...atom, text: { value: "\u210f", style: atom.text.style } } : operand([box(write([atom]), {}, { horizontal: true })]);
    case 21: return operand([box(write([atom]), {}, { rising: true, falling: true })]);
    case 22: return operand([box(write([atom]), {}, { rising: true })]);
    case 23: return operand([box(write([atom]), {}, { falling: true })]);
    case 29: return operand([element("m:bar", [properties("m:barPr", property("m:pos", "bot")), element("m:e", write([atom]))])]);
    default: throw new MtefProblem("mark", String(mark));
  }
}

/**
 * Strikes a character out; relations with a negated form of their own use it.
 * @param atom - Character.
 * @returns Negated atom of the same kind.
 */
function negate(atom: Atom): Atom {
  if (atom.text !== undefined) {
    const { value, style }: { value: string; style: OmmlRunStyle } = atom.text;
    const negated = `${value}\u0338`.normalize("NFC");
    if ([...negated].length === [...value].length || atom.kind === "relation") return { ...atom, text: { value: negated, style } };
  }
  return { ...operand([box(write([atom]), {}, { rising: true })]), kind: atom.kind };
}

/**
 * Builds a box with the given edges and strikes.
 * @param content - Content.
 * @param edges - Drawn edges.
 * @param strikes - Lines through the content.
 * @returns `m:borderBox`.
 */
export function box(content: readonly OmmlNode[], edges: Edges, strikes: Strikes = {}): OmmlElement {
  return element("m:borderBox", [properties("m:borderBoxPr", flag("m:hideTop", edges.top !== true), flag("m:hideBot", edges.bottom !== true),
    flag("m:hideLeft", edges.left !== true), flag("m:hideRight", edges.right !== true), flag("m:strikeH", strikes.horizontal === true),
    flag("m:strikeBLTR", strikes.rising === true), flag("m:strikeTLBR", strikes.falling === true)), element("m:e", content)]);
}

/**
 * Puts a stretching character over or under content that keeps its baseline.
 * @param content - Content.
 * @param character - Stretching character.
 * @param side - Where it goes.
 * @returns `m:groupChr`.
 */
export function group(content: readonly OmmlNode[], character: string, side: "above" | "below"): OmmlElement {
  return element("m:groupChr", [side === "above"
    ? properties("m:groupChrPr", property("m:chr", character), property("m:pos", "top"), property("m:vertJc", "bot"))
    : properties("m:groupChrPr", character === "\u23df" ? undefined : property("m:chr", character)), element("m:e", content)]);
}
