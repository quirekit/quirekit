import { OFDSourceError } from "../../error";
import { applySourceEdits } from "../../xml/edits";
import { parseSourceXml } from "../../xml/parse";
import type { SourceElement, SourceXml } from "../../xml/types";

/**
 * Loads a retained business XML entry with the same bounded parser as the source.
 * @param entries - Current transaction entries.
 * @param path - Normalized package path.
 * @returns Source-indexed XML.
 */
export function loadCustomXml(entries: ReadonlyMap<string, Uint8Array>, path: string) {
  const bytes = entries.get(path);
  if (!bytes) {
    throw new OFDSourceError(`Missing custom-data entry: ${path}`);
  }
  // A list keeps its bytes while only payloads change, so updating many namespaces in a row parses it once.
  let list = customLists.get(bytes);

  if (!list) {
    list = parseSourceXml(bytes, path);
    customLists.set(bytes, list);
  }
  return list;
}

/** Parsed custom-tag lists of `loadCustomXml`, by list bytes. */
const customLists = new WeakMap<Uint8Array, SourceXml>();

/**
 * Selects an unused path without replacing existing opaque archive content.
 * @param entries - Current transaction entries.
 * @param stem - Package-relative file stem.
 * @param extension - File extension without a dot.
 * @returns Collision-free entry path.
 */
export function freeCustomPath(entries: ReadonlyMap<string, Uint8Array>, stem: string, extension = "xml"): string {
  let index = 1;
  while (entries.has(`${stem}-${index}.${extension}`)) {
    index++;
  }
  return `${stem}-${index}.${extension}`;
}

/**
 * Appends a child, expanding an originally self-closing container when necessary.
 * @param text - Original complete XML.
 * @param root - Owning source element.
 * @param child - Valid complete child XML.
 * @returns Updated XML string.
 */
export function appendCustomXml(text: string, root: SourceElement, child: string): string {
  const edit = root.selfClosing
    ? { start: root.insertAt, end: root.contentAt, value: `>${child}</${root.name}>` }
    : { start: root.closeAt, end: root.closeAt, value: child };
  return applySourceEdits(text, [edit]);
}

/**
 * Escapes arbitrary Unicode for XML text or double-quoted attributes.
 * @param value - Valid XML character data.
 * @returns XML-safe representation.
 */
export function escapeCustomXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
