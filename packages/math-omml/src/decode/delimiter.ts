import { parseMathLatex } from "@quirekit/math";
import type { OmmlElement, OmmlNode } from "../types";
import { visibleTokens } from "../tokens/tokenize";
import { decodeMatrix, fitsEnvironment } from "./arrays";
import type { DecodeContext } from "./context";
import { child, properties, slotsOf, tagOf } from "./nodes";
import { delimiterSpellings, fencedMatrices } from "./tables";

/** Spellings of delimiters outside the table, memoized per character. */
const literalDelimiters = new Map<string, string>();

/**
 * Writes one delimiter; a character that cannot delimit is left out of the source.
 * @param character - OMML delimiter character.
 * @returns Spelling after `\left`, `\middle` or `\right`.
 */
function delimiter(character: string): string {
  const known = delimiterSpellings[character];
  if (known !== undefined) return known;
  let spelling = literalDelimiters.get(character);
  if (spelling === undefined) {
    const parsed = parseMathLatex(`\\left${character}x\\right.`);
    const fence = parsed.ok ? parsed.document.root.children[0] : undefined;
    literalDelimiters.set(character, spelling = fence?.kind === "fence" && fence.open !== "" && fence.content.children.length === 1 ? character : ".");
  }
  return spelling;
}

/**
 * Finds the structure that is the only content of a slot.
 * @param slot - Slot element.
 * @param tag - Expected structure tag.
 * @param ctx - Slot decoders.
 * @returns Structure element, or undefined.
 */
function onlyStructure(slot: OmmlNode | undefined, tag: string, ctx: DecodeContext): OmmlElement | undefined {
  const tokens = visibleTokens(ctx.tokens(slot));
  const node = tokens.length === 1 ? tokens[0]!.node : undefined;
  return node !== undefined && tagOf(node) === tag ? node : undefined;
}

/**
 * Decodes a delimiter pair, recognizing binomials and bracketed environments.
 * @param node - `m:d`.
 * @param ctx - Slot decoders.
 * @returns LaTeX source.
 */
export function decodeDelimiter(node: OmmlElement, ctx: DecodeContext): string {
  const values = properties(node, "m:dPr");
  const open = values.get("m:begChr") ?? "(", close = values.get("m:endChr") ?? ")", separator = values.get("m:sepChr") ?? "|";
  const slots = slotsOf(node, "m:e");
  if (slots.length === 1) {
    const fraction = open === "(" && close === ")" ? onlyStructure(slots[0], "m:f", ctx) : undefined;
    if (fraction !== undefined && properties(fraction, "m:fPr").get("m:type") === "noBar") {
      return `\\binom${ctx.group(child(fraction, "m:num"))}${ctx.group(child(fraction, "m:den"))}`;
    }
    const environment = fencedMatrices[`${open}|${close}`];
    const matrix = environment === undefined ? undefined : onlyStructure(slots[0], "m:m", ctx);
    // Matrices with other columns or baselines keep a plain bracket around an `array`.
    if (matrix !== undefined && fitsEnvironment(matrix, environment!)) return decodeMatrix(matrix, environment!, ctx);
  }
  return `\\left${delimiter(open)}${slots.map(slot => ctx.slot(slot)).join(`\\middle${delimiter(separator)}`)}\\right${delimiter(close)}`;
}
