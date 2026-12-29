import { child, childrenOf, elementsOf, tagOf, toggle, valueOf } from "../decode/nodes";
import { deletionLineTag } from "../tokens/object";
import type { OmmlElement, OmmlNode } from "../types";

/** Visible Word character formatting that MathML draws. */
export interface VisibleFormat {
  /** Text color as `#RRGGBB`; undefined for the automatic color. */
  readonly color?: string | undefined;
  /** Highlight or shading as a CSS color. */
  readonly background?: string | undefined;
  /** Font size in half-points. */
  readonly size?: number | undefined;
  /** Whether the text is struck through. */
  readonly strike: boolean;
  /** Color of the line through deleted content, drawn over the finished formula without taking room; undefined without one. */
  readonly struck?: string | undefined;
}

/** `w:highlight` names → CSS colors. */
const highlights: Readonly<Record<string, string>> = {
  yellow: "#FFFF00", green: "#00FF00", cyan: "#00FFFF", magenta: "#FF00FF", blue: "#0000FF", red: "#FF0000", darkBlue: "#000080",
  darkCyan: "#008080", darkGreen: "#008000", darkMagenta: "#800080", darkRed: "#800000", darkYellow: "#808000", darkGray: "#808080",
  lightGray: "#C0C0C0", black: "#000000", white: "#FFFFFF"
};

/**
 * Reads a hexadecimal color.
 * @param value - `RRGGBB` or a keyword such as `auto`.
 * @returns CSS color, or undefined for keywords.
 */
function hexColor(value: string | undefined): string | undefined {
  return value !== undefined && /^[0-9a-f]{6}$/iu.test(value) ? `#${value.toUpperCase()}` : undefined;
}

/** Foreground coverage of the striped and crossed shading patterns. */
const patterns: Readonly<Record<string, number>> = {
  solid: 1, horzStripe: 0.5, vertStripe: 0.5, reverseDiagStripe: 0.5, diagStripe: 0.5, horzCross: 0.5, diagCross: 0.5, thinHorzStripe: 0.25,
  thinVertStripe: 0.25, thinReverseDiagStripe: 0.25, thinDiagStripe: 0.25, thinHorzCross: 0.25, thinDiagCross: 0.25
};

/**
 * Reads the color a shading shows, mixing its pattern over its fill.
 * @param shading - `w:shd`, if written.
 * @returns CSS color, or undefined when it paints nothing.
 */
function shadingColor(shading: OmmlElement | undefined): string | undefined {
  const attributes = (shading?.[":@"] ?? {}) as Record<string, string>;
  const pattern = attributes["@_w:val"] ?? "clear", percent = /^pct(\d+)$/u.exec(pattern);
  const coverage = percent === null ? patterns[pattern] ?? 0 : Number(percent[1]) / 100;
  const fill = hexColor(attributes["@_w:fill"]);
  if (pattern === "nil" || coverage === 0) return pattern === "nil" ? undefined : fill;
  const channels = (color: string): number[] => [1, 3, 5].map(index => Number.parseInt(color.slice(index, index + 2), 16));
  const front = channels(hexColor(attributes["@_w:color"]) ?? "#000000");
  return `#${channels(fill ?? "#FFFFFF").map((value, index) => Math.round(front[index]! * coverage + value * (1 - coverage)).toString(16).padStart(2, "0")).join("").toUpperCase()}`;
}

/**
 * Reads the visible formatting of a `w:rPr`.
 * @param properties - Word run properties, if written.
 * @returns Formatting with defaults left undefined or false.
 */
export function visibleFormat(properties: OmmlElement | undefined): VisibleFormat {
  const size = Number(valueOf(child(properties, "w:sz")));
  return {
    color: hexColor(valueOf(child(properties, "w:color"))),
    background: highlights[valueOf(child(properties, "w:highlight")) ?? ""] ?? shadingColor(child(properties, "w:shd")),
    size: size > 0 && size <= 3276 ? size : undefined,
    strike: toggle(properties, "w:strike") === true || toggle(properties, "w:dstrike") === true,
    struck: hexColor(valueOf(child(properties, deletionLineTag)))
  };
}

/**
 * Counts the characters of a formula by one formatting value.
 * @param element - Formula element.
 * @param read - Reads the value from the formatting of a run.
 * @returns Character counts; undefined counts characters without the formatting.
 */
function countCharacters<Value>(element: OmmlElement, read: (format: VisibleFormat) => Value | undefined): Map<Value | undefined, number> {
  const counts = new Map<Value | undefined, number>();
  const visit = (node: OmmlNode, value: Value | undefined): void => {
    const tag = tagOf(node);
    if (tag === undefined || tag === "w:del" || tag === "w:moveFrom") return;
    if (tag === "m:t" || tag === "w:t") {
      const length = childrenOf(node).reduce((sum, item) => sum + String((item as { "#text"?: unknown })["#text"] ?? "").trim().length, 0);
      counts.set(value, (counts.get(value) ?? 0) + length);
      return;
    }
    const own = child(node, "w:rPr");
    const inner = own === undefined ? value : read(visibleFormat(own));
    for (const item of elementsOf(node)) visit(item, inner);
  };
  visit(element, undefined);
  return counts;
}

/**
 * Finds the size most characters of a formula have.
 * @param element - Formula element.
 * @returns Half-points, or undefined when most characters follow their paragraph.
 */
export function baseSize(element: OmmlElement): number | undefined {
  let best: number | undefined, most = 0;
  for (const [size, count] of countCharacters(element, format => format.size)) if (count > most) [best, most] = [size, count];
  return best;
}

/**
 * Finds the color most characters of a formula have, so the rest of it is drawn as one connected piece.
 * @param element - Formula element.
 * @returns CSS color, or undefined when no other color outnumbers the automatic one.
 */
export function baseColor(element: OmmlElement): string | undefined {
  const counts = countCharacters(element, format => format.color);
  let best: string | undefined, most = counts.get(undefined) ?? 0;
  for (const [color, count] of counts) if (count > most) [best, most] = [color, count];
  return best;
}

/**
 * Finds the background shared by every character and control character of a node.
 * @param node - Formula node.
 * @returns CSS color; undefined for a node without characters, null when backgrounds differ or are missing.
 */
export function uniformBackground(node: OmmlNode): string | null | undefined {
  const tag = tagOf(node);
  if (tag === undefined || tag === "w:del" || tag === "w:moveFrom") return undefined;
  if (tag === "m:t" || tag === "w:t") return null;
  const own = child(node, "w:rPr");
  const inner = childrenOf(node).filter(item => item !== own).map(uniformBackground);
  if (own !== undefined) return visibleFormat(own).background ?? null;
  const found = inner.filter(item => item !== undefined);
  return found.length === 0 ? undefined : found.every(item => item === found[0]) ? found[0] : null;
}

/**
 * Reports whether Word underlines a formula. It draws one line below the whole formula, and none when only part is underlined.
 * @param formula - Formula element.
 * @returns Whether every character is underlined.
 */
export function isUnderlined(formula: OmmlElement): boolean {
  let runs = 0;
  /**
   * Checks the characters inside one node.
   * @param node - Formula node.
   * @returns Whether all of them are underlined.
   */
  const visit = (node: OmmlNode): boolean => {
    const tag = tagOf(node);
    if (tag === undefined || tag === "m:ctrlPr" || tag === "w:del" || tag === "w:moveFrom") return true;
    if (tag !== "m:r" && tag !== "w:r") return childrenOf(node).every(visit);
    runs++;
    const holder = childrenOf(node).find(item => tagOf(item) === "w:ins") ?? node;
    return !["none", undefined].includes(valueOf(child(child(holder, "w:rPr"), "w:u")));
  };
  return visit(formula) && runs > 0;
}
