import { decodeSourceXmlText } from "../../preservation/xml/encoding";
import { parseXmlTree } from "../xml/tree";

const plain = /^(?:txt|text\/plain)(?:\s*;\s*charset\s*=\s*("?)(gb18030|gbk|gb2312|utf-8|utf-16(?:le|be)?)\1)?$/iu;
const xml = /^(?:xml|(?:application|text)\/xml)$/iu;
const active = new Set(["http://www.w3.org/2001/XInclude", "http://www.w3.org/1999/xhtml",
  "http://www.w3.org/2000/svg", "http://www.w3.org/1999/XSL/Transform", "http://www.w3.org/2000/09/xmldsig#"]);

/**
 * @param format - Attachment Format declaration, including an optional plain text charset.
 * @returns Whether the payload can be assessed for retention as a text attachment.
 */
export function isOFDTextAttachmentFormat(format: string): boolean {
  return plain.test(format.trim()) || xml.test(format.trim());
}

/**
 * Uses an explicit charset or byte-order mark. A plain file without either must be valid UTF-8.
 * @param bytes - Original attachment bytes.
 * @param declared - Optional explicit character set.
 * @returns Decoded text for inspection only, or undefined when signatures conflict.
 */
function decodeText(bytes: Uint8Array, declared?: string): string | undefined {
  const bom = bytes[0] === 0xff && bytes[1] === 0xfe ? "utf-16le" : bytes[0] === 0xfe && bytes[1] === 0xff ? "utf-16be"
    : bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf ? "utf-8" : undefined;
  if (declared === "utf-16" && !bom?.startsWith("utf-16")) return;
  if (bom && declared && declared !== "utf-16" && declared !== bom) return;
  return new TextDecoder(bom ?? declared ?? "utf-8", { fatal: true }).decode(bytes);
}

/**
 * Verify the original payload, with the same declaration rules as structural XML but without
 * dispatching any external resource or turning an XML signature into an ordinary text claim.
 * @param format - Declared text or XML format.
 * @param bytes - Original payload, never normalized in place.
 * @returns Whether this is supported, self-contained text under the archival retention rule.
 */
export function isOFDArchiveTextAttachment(format: string, bytes: Uint8Array): boolean {
  const type = format.trim(), text = plain.exec(type);
  if (!text && !xml.test(type)) return false;
  try {
    const value = text ? decodeText(bytes, text[2]?.toLowerCase()) : decodeSourceXmlText(bytes, "attachment");
    if (value === undefined || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/u.test(value)) return false;
    if (text) return true;
    // Ignore literal markup in comments and CDATA. Reject declarations and processing
    // instructions before parsing, including external DTDs and stylesheet requests.
    const markup = value.replace(/^\uFEFF?<\?xml\s[^?]*\?>/u, "").replace(/<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>/gu, "");
    if (/<!(?:DOCTYPE|ENTITY)|<\?/iu.test(markup)) return false;
    const parsed = parseXmlTree(value);
    if (!parsed.root || parsed.errors.length) return false;
    // Inspect resolved namespaces and decoded attributes, including numeric character references.
    const pending = [parsed.root];
    for (const node of pending) {
      if (active.has(node.namespace) || /^(?:script|iframe|object|embed)$/iu.test(node.local)) return false;
      for (const attribute of node.attributes) {
        if (attribute.namespace === "http://www.w3.org/2000/xmlns/") continue;
        if (/^(?:schemaLocation|noNamespaceSchemaLocation|src|href|poster|data-src)$/iu.test(attribute.local)
          && !attribute.value.trim().startsWith("#")) return false;
        if (attribute.qname === "xml:base") return false;
      }
      for (const child of node.children) if (child.kind === "element") pending.push(child);
    }
    return true;
  } catch {
    return false;
  }
}
