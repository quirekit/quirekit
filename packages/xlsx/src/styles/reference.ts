import type { Element } from "@xmldom/xmldom";
import { readIndex } from "../opc/xml";

/**
 * @param style - Concrete cell or named style.
 * @param base - The named style it refers to.
 * @param key - The id attribute shared by style records.
 * @param apply - Flag for the style group.
 * @returns Active index, accounting for explicit inheritance.
 */
export function appliedStyleIndex(style: Element, base: Element | undefined, key: string, apply: string): number | undefined {
  const inherited = readIndex(base, key);
  return ["0", "false"].includes(style.getAttribute(apply) ?? "") ? inherited : readIndex(style, key) ?? inherited;
}
