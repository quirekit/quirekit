import { child, childrenOf, tagOf, valueOf } from "../decode/nodes";
import { isTextFont } from "../tokens/run";
import type { OmmlTextHolder, OmmlToken } from "../tokens/types";
import type { OmmlElement } from "../types";
import { element } from "../xml/build";

/** Revision records and conditional marks that belong to the original text only. */
const revisions = new Set(["w:rPrChange", "w:ins", "w:del", "w:moveFrom", "w:moveTo"]);

/** Bold and italic that Word writes to match the math style of a run. */
const styleProperties = new Set(["w:b", "w:bCs", "w:i", "w:iCs"]);

/** Word formatting that inserted content continues. */
export interface InheritedFormat {
  /** `w:rPr` children without revision records. */
  readonly properties: readonly OmmlElement[];
  /** Font command of the source character; undefined when it comes from a structure. */
  readonly font: string | undefined;
}

/**
 * Finds the `w:rPr` that formats a run part.
 * @param holder - Run content owner.
 * @returns Word run properties, if written.
 */
function wordProperties(holder: OmmlTextHolder): OmmlElement | undefined {
  return (holder.inner?.properties ?? holder.properties).find(item => tagOf(item) === "w:rPr");
}

/**
 * Reads the formatting that content placed next to a token continues.
 * @param token - Neighbouring token.
 * @returns Its formatting, or undefined when it carries none.
 */
export function formatOf(token: OmmlToken | undefined): InheritedFormat | undefined {
  if (token === undefined || token.kind === "mark") return undefined;
  let source: OmmlElement | undefined;
  if (token.holder !== undefined) source = wordProperties(token.holder) ?? element("w:rPr");
  else if (token.node !== undefined) {
    const container = childrenOf(token.node).find(item => /Pr$/u.test(tagOf(item) ?? ""));
    source = child(child(container, "m:ctrlPr"), "w:rPr");
  }
  if (source === undefined) return undefined;
  const properties = childrenOf(source).filter((item): item is OmmlElement => tagOf(item) !== undefined && !revisions.has(tagOf(item)!));
  return { properties, font: token.kind === "character" ? token.font : undefined };
}

/**
 * Applies inherited formatting to the `w:rPr` the encoder wrote.
 * @param own - Encoded `w:rPr`.
 * @param format - Inherited formatting.
 * @param font - Font command of the new content; undefined for a structure.
 * @returns Combined `w:rPr`.
 */
export function inheritFormat(own: OmmlElement, format: InheritedFormat | undefined, font?: string): OmmlElement {
  if (format === undefined) return own;
  const sameFont = font === undefined || format.font === undefined || format.font === font;
  // A formula character needs a mathematical font, whatever font the neighbouring text uses.
  const keepsFace = format.font === undefined || isTextFont(format.font) === (font !== undefined && isTextFont(font));
  const face = child(own, "w:rFonts");
  const properties = format.properties.filter(item => (sameFont || !styleProperties.has(tagOf(item)!)) && (keepsFace || tagOf(item) !== "w:rFonts"));
  if (face !== undefined && !properties.some(item => tagOf(item) === "w:rFonts")) {
    // CT_RPr order: the character style precedes the fonts.
    properties.splice(properties[0] !== undefined && tagOf(properties[0]) === "w:rStyle" ? 1 : 0, 0, face);
  }
  return element("w:rPr", properties);
}

/** Properties that only restate routine math formatting. */
const routine = new Set(["w:rFonts", "w:i", "w:iCs", "w:lang", "w:noProof"]);

/**
 * Reports whether Word formatting goes beyond the routine formatting of a formula.
 * @param properties - `w:rPr` element.
 * @returns Whether anything in it would be lost by re-encoding the formula.
 */
export function hasOwnFormatting(properties: OmmlElement): boolean {
  return childrenOf(properties).some((item) => {
    const tag = tagOf(item);
    return tag !== undefined && !routine.has(tag) && !(tag === "w:color" && valueOf(item as OmmlElement) === "auto");
  });
}
