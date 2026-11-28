import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex, utf8ToBytes } from "@noble/hashes/utils.js";
import { childElements } from "../xml/query";
import { parseXmlTree } from "../xml/tree";
import type { XmlElement } from "../xml/types";

/**
 * Computes a formatting-independent fingerprint of one schema file.
 *
 * The fingerprint covers element names and attribute values in document order
 * with whitespace collapsed, and ignores comments, namespace declarations and
 * `xs:annotation`, so copies extracted from the standard text and copies
 * reformatted by others compare equal exactly when their declarations agree.
 *
 * @param text - Schema file text.
 * @returns Lowercase hexadecimal SHA-256 of the canonical form.
 * @throws Error when the text is not well-formed XML.
 */
export function fingerprintSchemaText(text: string): string {
  const { root, errors } = parseXmlTree(text);
  if (!root || errors.length > 0) {
    throw new Error(`Schema text is not well-formed: ${errors.join("; ")}`);
  }
  return bytesToHex(sha256(utf8ToBytes(canonicalLines(root).join("\n"))));
}

/**
 * Serializes declarations into canonical lines.
 *
 * @param root - Schema root element.
 * @returns One line per retained element, indented by depth.
 */
function canonicalLines(root: XmlElement): string[] {
  const lines: string[] = [];
  const visit = (element: XmlElement, depth: number): void => {
    if (element.local === "annotation" || element.local === "documentation") {
      return;
    }

    const attributes = element.attributes
      .filter(attribute => !attribute.qname.startsWith("xmlns"))
      .map(attribute => `${attribute.qname}=${attribute.value.replace(/\s+/gu, " ").trim()}`)
      .sort();
    lines.push(`${"  ".repeat(depth)}${element.local} ${attributes.join(" ")}`);

    for (const child of childElements(element)) {
      visit(child, depth + 1);
    }
  };
  visit(root, 0);
  return lines;
}
