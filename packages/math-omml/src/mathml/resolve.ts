import { child, childrenOf, tagOf, valueOf } from "../decode/nodes";
import type { OmmlElement, OmmlNode } from "../types";
import { property, withChildren } from "../xml/build";

/** Theme color binding of a Word property. */
export interface OmmlThemeColor {
  /** Slot such as `accent1` or `text1`. */
  readonly slot: string;
  /** Hexadecimal tint byte. */
  readonly tint?: string | undefined;
  /** Hexadecimal shade byte. */
  readonly shade?: string | undefined;
}

/** Formatting a character style gives formula text. */
export interface OmmlStyleFormat {
  /** Text color as `#RRGGBB`. */
  readonly color?: string | undefined;
  /** Highlight or shading as `#RRGGBB`. */
  readonly background?: string | undefined;
  /** Font size in points. */
  readonly fontSize?: number | undefined;
  /** Whether the text is struck through. */
  readonly strike?: boolean | undefined;
}

/** Document resources and overrides that decide how a formula looks. */
export interface OmmlFormatResources {
  /** Resolves a theme color; undefined keeps the color written beside the binding. */
  readonly themeColor?: (color: OmmlThemeColor) => string | undefined;
  /** Resolves a character style by its identity. */
  readonly characterStyle?: (id: string) => OmmlStyleFormat | undefined;
  /** `w:rPr` children that formatting outside the formula replaces. */
  readonly overridden?: ReadonlySet<string> | undefined;
}

/**
 * Reads an attribute of a Word property.
 * @param node - Property element.
 * @param name - Local attribute name.
 * @returns Raw value, or undefined.
 */
function attribute(node: OmmlElement, name: string): string | undefined {
  return (node[":@"] as Record<string, string> | undefined)?.[`@_w:${name}`];
}

/**
 * Replaces a theme binding by the color it currently stands for.
 * @param node - `w:color` or `w:shd`.
 * @param target - Attribute that holds the literal color.
 * @param prefix - Name of the binding attribute.
 * @param resolve - Theme lookup.
 * @returns The element, unchanged when nothing is bound or resolved.
 */
function resolveBinding(node: OmmlElement, target: string, prefix: string, resolve: OmmlFormatResources["themeColor"]): OmmlElement {
  const slot = attribute(node, prefix);
  const color = slot === undefined ? undefined : resolve?.({ slot, tint: attribute(node, `${prefix === "themeFill" ? prefix : "theme"}Tint`), shade: attribute(node, `${prefix === "themeFill" ? prefix : "theme"}Shade`) });
  return color === undefined ? node : { ...node, ":@": { [`@_w:${target}`]: color.slice(1).toUpperCase(), ...prefix === "themeFill" ? { "@_w:val": attribute(node, "val") ?? "clear" } : {} } } as OmmlElement;
}

/**
 * Writes the formatting of one `w:rPr` with literal values only.
 * @param properties - Word run properties.
 * @param resources - Document resources and overrides.
 * @returns Properties whose visible formatting needs no document to read.
 */
function resolveProperties(properties: OmmlElement, resources: OmmlFormatResources): OmmlElement {
  const overridden = resources.overridden;
  const id = valueOf(child(properties, "w:rStyle"));
  const style = id === undefined || overridden?.has("w:rStyle") ? undefined : resources.characterStyle?.(id);
  // Direct formatting wins over the character style, so the style only fills properties that are not written.
  const inherited = style === undefined ? [] : [
    style.color === undefined ? undefined : property("w:color", style.color.slice(1)),
    style.background === undefined || child(properties, "w:highlight") ? undefined : { "w:shd": [], ":@": { "@_w:val": "clear", "@_w:fill": style.background.slice(1) } } as OmmlElement,
    style.fontSize === undefined ? undefined : property("w:sz", String(style.fontSize * 2)),
    style.strike === true ? property("w:strike", "1") : undefined
  ].filter((item): item is OmmlElement => item !== undefined && child(properties, tagOf(item)!) === undefined);
  return withChildren(properties, [...childrenOf(properties), ...inherited].filter(item => !overridden?.has(tagOf(item) ?? "")).map((item) => {
    const tag = tagOf(item);
    if (tag === "w:color") return resolveBinding(item as OmmlElement, "val", "themeColor", resources.themeColor);
    return tag === "w:shd" ? resolveBinding(item as OmmlElement, "fill", "themeFill", resources.themeColor) : item;
  }));
}

/** Properties whose look depends on the document. */
const bound = /"@_w:theme(?:Color|Fill)"|"w:rStyle"/u;

/**
 * Resolves theme colors and character styles of a formula for display, and drops formatting that something outside the
 * formula replaces. The result describes its look completely; it is never written back.
 * @param formula - `m:oMath` or `m:oMathPara`.
 * @param resources - Document resources and overrides.
 * @returns Formula with literal formatting; the same object when nothing depends on the resources.
 */
export function resolveOmmlFormat(formula: OmmlElement, resources: OmmlFormatResources): OmmlElement {
  if (!resources.overridden?.size && !bound.test(JSON.stringify(formula))) return formula;
  /**
   * Resolves the formatting inside one node.
   * @param node - Formula node.
   * @returns Resolved node.
   */
  const visit = (node: OmmlNode): OmmlNode => {
    const tag = tagOf(node);
    if (tag === undefined) return node;
    return tag === "w:rPr" ? resolveProperties(node as OmmlElement, resources) : withChildren(node as OmmlElement, childrenOf(node).map(visit));
  };
  return visit(formula) as OmmlElement;
}
