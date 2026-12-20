import { StorageError } from "../errors.js";

/** Parses XML text. Servers without `DOMParser` supply their own. */
export type StorageXmlParser = (text: string) => Document;

/**
 * Parses XML with the browser's parser.
 *
 * @param text - XML text.
 * @returns Parsed document.
 */
export const parseStorageXml: StorageXmlParser = text => {
  const document = new DOMParser().parseFromString(text, "application/xml");
  if (document.getElementsByTagName("parsererror").length > 0) throw new StorageError("unexpected", "The storage answered with invalid XML.");
  return document;
};

/**
 * Finds direct children by local name, whatever namespace prefix the server chose.
 *
 * @param parent - Parent element.
 * @param name - Local name.
 * @returns Matching children.
 */
export function xmlChildren(parent: Element, name: string): Element[] {
  return Array.from(parent.children).filter(child => child.localName === name);
}

/**
 * Reads the text of the first direct child with a local name.
 *
 * @param parent - Parent element.
 * @param name - Local name.
 * @returns Trimmed text, or undefined when absent or empty.
 */
export function xmlText(parent: Element, name: string): string | undefined {
  return xmlChildren(parent, name)[0]?.textContent?.trim() || undefined;
}
