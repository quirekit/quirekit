import { child, tagOf, valueOf } from "../decode/nodes";
import type { OmmlElement } from "../types";

/** Single line spacing of Cambria Math, the distance Word keeps between the baselines of two rows, in em. */
export const wordRowPitch = 1.172;

/** Gap between matrix columns without settings, in em. */
export const wordColumnGap = 1;

/**
 * Reads a number written by a table property.
 * @param properties - `m:mPr` or `m:eqArrPr`.
 * @param tag - Property tag.
 * @returns Non-negative value, or zero when it is absent or damaged.
 */
function amount(properties: OmmlElement, tag: string): number {
  const value = Number(valueOf(child(properties, tag)) ?? 0);
  return value > 0 ? value : 0;
}

/**
 * Reads the row and column settings of a matrix or equation array as MathML attributes. Row settings are the distance between
 * baselines; Word widens it where the rows would touch.
 * @param node - Structure element.
 * @param fontSize - Font size of the table in points, for lengths written in twips.
 * @returns Attributes of `<mtable>`, or undefined when Word uses its defaults.
 */
export function tableSpacing(node: OmmlElement, fontSize: number): string | undefined {
  const tag = tagOf(node);
  if (tag !== "m:m" && tag !== "m:eqArr") return undefined;
  const properties = child(node, `${tag}Pr`);
  if (properties === undefined) return undefined;
  const em = (twips: number): number => twips / 20 / fontSize;
  /**
   * Applies one spacing rule.
   * @param rule - Rule property.
   * @param value - Property holding the custom amount.
   * @param single - Length of single spacing in em.
   * @returns Length in em.
   */
  const measure = (rule: string, value: string, single: number): number => {
    switch (amount(properties, rule)) {
      case 1: return single * 1.5;
      case 2: return single * 2;
      case 3: return em(amount(properties, value));
      // Multiples count half lines and half ems.
      case 4: return single / 2 * amount(properties, value);
      default: return single;
    }
  };
  const row = measure("m:rSpRule", "m:rSp", wordRowPitch);
  const gap = tag === "m:m" ? measure("m:cGpRule", "m:cGp", wordColumnGap) : wordColumnGap;
  const width = tag === "m:m" ? em(amount(properties, "m:cSp")) : 0;
  const attributes = [
    ...row === wordRowPitch ? [] : [`data-row-pitch="${Number(row.toFixed(4))}"`],
    ...gap === wordColumnGap ? [] : [`columnspacing="${Number(gap.toFixed(4))}em"`],
    ...width === 0 ? [] : [`data-column-width="${Number(width.toFixed(4))}"`]
  ];
  return attributes.length === 0 ? undefined : attributes.join(" ");
}
