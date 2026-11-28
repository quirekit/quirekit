import { attributeValue, childElements } from "../xml/query";
import type { XmlElement } from "../xml/types";
import type { XsdContent, XsdParticle } from "./types";

/** XML Schema namespace. */
export const xsdNamespace = "http://www.w3.org/2001/XMLSchema";

/** XSD constructs this interpreter understands; any other construct is rejected. */
const supported = new Set([
  "schema",
  "include",
  "element",
  "attribute",
  "complexType",
  "simpleType",
  "restriction",
  "enumeration",
  "extension",
  "complexContent",
  "simpleContent",
  "sequence",
  "choice",
  "annotation",
  "documentation"
]);

/**
 * Appends an extension particle to inherited content, as XSD extension does.
 *
 * @param base - Content inherited from the base type.
 * @param own - Particle declared by the extension, if any.
 * @param name - Type name for error messages.
 * @returns Merged content.
 */
export function extendContent(
  base: XsdContent,
  own: XsdParticle | undefined,
  name: string
): XsdContent {
  if (base.kind === "any" || base.kind === "simple") {
    if (own) {
      throw new Error(`${name} adds elements to non-element content.`);
    }
    return base;
  }
  if (!own) {
    return base;
  }
  if (base.kind === "empty") {
    return { kind: "elements", particle: own };
  }
  return {
    kind: "elements",
    particle: { kind: "sequence", min: 1, max: 1, items: [base.particle, own] }
  };
}

/**
 * Rejects schema constructs outside the interpreted subset.
 *
 * @param node - Schema element to check recursively.
 * @param file - File name for the error message.
 * @throws Error on an unsupported construct.
 */
export function assertSupported(node: XmlElement, file: string): void {
  if (node.namespace !== xsdNamespace) {
    return;
  }
  if (!supported.has(node.local)) {
    throw new Error(`${file} uses unsupported construct xs:${node.local}.`);
  }
  if (node.local === "documentation") {
    return;
  }
  for (const child of childElements(node)) {
    assertSupported(child, file);
  }
}

/**
 * Returns the single child with a given local name.
 *
 * @param node - Parent schema element.
 * @param local - Required child local name.
 * @returns The child.
 * @throws Error when the child is missing.
 */
export function only(node: XmlElement, local: string): XmlElement {
  const child = childElements(node).find(item => item.local === local);
  if (!child) {
    throw new Error(`Expected xs:${local} inside xs:${node.local}.`);
  }
  return child;
}

/**
 * Reads a required schema attribute.
 *
 * @param node - Schema element.
 * @param name - Attribute name.
 * @returns Attribute value.
 * @throws Error when the attribute is missing.
 */
export function required(node: XmlElement, name: string): string {
  const value = attributeValue(node, name);
  if (value === undefined) {
    throw new Error(`xs:${node.local} is missing ${name}.`);
  }
  return value;
}
