import { svgNamespace } from "./constants";
import { escapeSvgAttribute } from "./format";

/** Backend-neutral SVG element description shared by DOM creation and string serialization. */
export interface SvgNodeDescription {
  /** Element tag name. */
  readonly tag: string;
  /** Attribute values by name. */
  readonly attrs: Readonly<Record<string, string>>;
  /** Child elements in paint order. */
  readonly children?: readonly SvgNodeDescription[];
}

/**
 * Creates DOM nodes for an element description.
 *
 * @param document - Owner document.
 * @param node - Element description.
 * @returns SVG element with its children.
 */
export function createSvgNode(document: Document, node: SvgNodeDescription): SVGElement {
  const element = document.createElementNS(svgNamespace, node.tag) as SVGElement;
  for (const [name, value] of Object.entries(node.attrs)) element.setAttribute(name, value);
  for (const child of node.children ?? []) element.append(createSvgNode(document, child));
  return element;
}

/**
 * Serializes an element description as markup.
 *
 * @param node - Element description.
 * @returns SVG markup.
 */
export function serializeSvgNode(node: SvgNodeDescription): string {
  const attrs = Object.entries(node.attrs).map(([name, value]) => ` ${name}="${escapeSvgAttribute(value)}"`).join("");
  const children = node.children ?? [];
  return children.length === 0 ? `<${node.tag}${attrs} />` : `<${node.tag}${attrs}>${children.map(serializeSvgNode).join("")}</${node.tag}>`;
}
