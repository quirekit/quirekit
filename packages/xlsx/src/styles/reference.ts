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
  return localStyleIndex(style.getAttribute(apply), readIndex(style, key)) ?? readIndex(base, key);
}

/** @param apply - Native apply flag. @param index - Explicit number or style reference.
 * @returns Local override, or undefined when the base supplies the effective value. */
export function localStyleIndex(apply: string | null | undefined, index: number | undefined): number | undefined {
  return apply === "0" || apply === "false" ? undefined : index;
}
