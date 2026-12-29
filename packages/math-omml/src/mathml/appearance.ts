import { childrenOf, tagOf } from "../decode/nodes";
import type { OmmlElement, OmmlNode } from "../types";
import { baseSize, isUnderlined, visibleFormat } from "./format";
import { deletionColor, fixedBrackets, inkColor } from "./prepare";
import { tableSpacing } from "./spacing";

/** What Word shows of a formula beyond its LaTeX. */
export interface OmmlAppearance {
  /** Font size in points of most characters; undefined when they follow their paragraph. */
  readonly fontSize: number | undefined;
  /** Whether colors, shading, lines, local sizes, table spacing or fixed brackets need `ommlToMathML`. */
  readonly formatted: boolean;
}

/**
 * Reads the visible Word formatting of a formula.
 * @param element - `m:oMath` or `m:oMathPara`.
 * @returns Base size and whether LaTeX alone would look different.
 */
export function ommlAppearance(element: OmmlElement): OmmlAppearance {
  const size = baseSize(element);
  /**
   * Searches for formatting that differs from plain formula text.
   * @param node - Formula node.
   * @returns Whether any was found.
   */
  const formatted = (node: OmmlNode): boolean => {
    const tag = tagOf(node);
    if (tag === undefined || tag === "m:ctrlPr" || tag === "w:del" || tag === "w:moveFrom") return false;
    if (tag === "w:rPr") {
      const format = visibleFormat(node as OmmlElement);
      return format.color !== undefined || format.background !== undefined || format.strike || format.struck !== undefined || (format.size !== undefined && format.size !== size);
    }
    return inkColor(node as OmmlElement) !== undefined || deletionColor(node as OmmlElement) !== undefined || fixedBrackets(node as OmmlElement)
      || tableSpacing(node as OmmlElement, 1) !== undefined || childrenOf(node).some(formatted);
  };
  return { fontSize: size === undefined ? undefined : size / 2, formatted: formatted(element) || isUnderlined(element) };
}
