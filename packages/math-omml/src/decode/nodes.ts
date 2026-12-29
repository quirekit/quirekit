import { propertyValue } from "../defaults";
import type { OmmlElement, OmmlNode } from "../types";

/**
 * Reads the tag of a preserve-order element.
 * @param node - Element or text.
 * @returns Tag, or undefined for text.
 */
export function tagOf(node: OmmlNode): string | undefined {
  return Object.keys(node).find(key => key !== ":@" && key !== "#text");
}

/**
 * Reads the children of an element.
 * @param node - Element.
 * @returns Child nodes.
 */
export function childrenOf(node: OmmlNode): readonly OmmlNode[] {
  const tag = tagOf(node);
  const children = tag === undefined ? undefined : (node as OmmlElement)[tag];
  return Array.isArray(children) ? children as readonly OmmlNode[] : [];
}

/**
 * Lists child elements, skipping Word's routine control properties.
 * @param node - Element.
 * @returns Meaningful child elements.
 */
export function elementsOf(node: OmmlNode): OmmlElement[] {
  return childrenOf(node).filter((item): item is OmmlElement => {
    const tag = tagOf(item);
    return tag !== undefined && tag !== "m:ctrlPr";
  });
}

/**
 * Finds the first child element with a tag.
 * @param node - Parent element.
 * @param tag - Child tag.
 * @returns Child element, or undefined.
 */
export function child(node: OmmlNode | undefined, tag: string): OmmlElement | undefined {
  return node === undefined ? undefined : childrenOf(node).find((item): item is OmmlElement => tagOf(item) === tag);
}

/**
 * Reads the `m:val` or `w:val` of a property element.
 * @param node - Property element.
 * @returns Raw value, or undefined when absent.
 */
export function valueOf(node: OmmlElement | undefined): string | undefined {
  const attributes = node?.[":@"] as Record<string, string> | undefined;
  return attributes?.["@_m:val"] ?? attributes?.["@_w:val"];
}

/**
 * Reads a boolean property of a container.
 * @param container - Property container.
 * @param tag - Toggle tag.
 * @returns Its value, or undefined when it is not written.
 */
export function toggle(container: OmmlElement | undefined, tag: string): boolean | undefined {
  const node = child(container, tag);
  return node === undefined ? undefined : !/^(?:0|off|false)$/u.test(valueOf(node) ?? "1");
}

/**
 * Reads a structure's properties as tag → effective value; toggles read as `1` or `0`.
 * @param node - Structure element.
 * @param propertiesTag - Property container tag such as `m:fPr`.
 * @returns Property values that are written.
 */
export function properties(node: OmmlNode, propertiesTag: string): Map<string, string> {
  const values = new Map<string, string>();
  const container = child(node, propertiesTag);
  for (const property of container === undefined ? [] : elementsOf(container)) {
    const tag = tagOf(property)!;
    const value = propertyValue(tag, property);
    if (value !== undefined) values.set(tag, value);
  }
  return values;
}

/**
 * Lists the slots of an element with one tag.
 * @param node - Structure element.
 * @param tag - Slot tag such as `m:e`.
 * @returns Slots in order.
 */
export function slotsOf(node: OmmlNode, tag: string): OmmlElement[] {
  return elementsOf(node).filter(item => tagOf(item) === tag);
}
