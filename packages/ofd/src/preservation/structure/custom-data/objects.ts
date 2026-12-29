import { OFDSourceError } from "../../error";
import type { SourceBase } from "../../model/types";
import { parseSourceXml } from "../../xml/parse";
import type { SourceElement } from "../../xml/types";
import { readSourceCustomTags } from "./read";
import type { OFDObjectReference, OFDObjectTagNode, OFDObjectTags } from "./types";
import { escapeCustomXml, loadCustomXml } from "./xml";

const namePattern = /^[\p{L}_][\p{L}\p{N}._-]*$/u;
const idPattern = /^[1-9]\d{0,9}$/u;

/** @param reason - Failed invariant. @returns Never publishes a partial tree. */
function invalid(reason: string): never {
  throw new OFDSourceError("Invalid ObjectRef tree: " + reason);
}

/** @param node - Business element. @returns Unqualified metadata only. */
function attributes(node: SourceElement): Record<string, string> {
  const result: Record<string, string> = Object.create(null);
  for (const [key, attr] of node.attributes) {
    if (key === "xmlns" || key.startsWith("xmlns:")) continue;
    if (!namePattern.test(key)) invalid("qualified attribute");
    result[key] = attr.value;
  }
  return result;
}

/** @param node - One group or leaf. @param namespace - Single payload namespace.
 * @returns The ordered structure without any unrelated XML content.
 */
function decode(node: SourceElement, namespace: string): OFDObjectTagNode {
  if (node.namespace !== namespace || node.localName === "ObjectRef" || node.text.trim() || !node.children.length) {
    invalid("mixed or empty content");
  }
  const values = attributes(node);
  const common = { name: node.localName, ...(Object.keys(values).length && { attributes: values }) };
  if (node.children[0]!.localName !== "ObjectRef") {
    return { ...common, children: node.children.map(child => decode(child, namespace)) };
  }
  const references = node.children.map(child => {
    const attrs = attributes(child);
    if (child.namespace !== namespace || child.localName !== "ObjectRef" || child.children.length
      || !attrs.PageRef || Object.keys(attrs).length !== 1) invalid("invalid leaf");
    return { pageRef: attrs.PageRef, objectIds: child.text.split(",").map(id => id.trim()) };
  });
  return { ...common, references };
}

/**
 * Check actual drawing ownership. IDs in other pages or documents cannot satisfy the reference.
 * @param base - Latest source graph.
 * @param path - Owning document.
 * @param root - Parsed semantic tree.
 */
function validate(base: SourceBase, path: string, root: OFDObjectTagNode): void {
  if (base.invalidIdDocuments.has(path)) invalid("ambiguous IDs");
  const pages = new Map(base.pages.filter(page => page.documentPath === path).map(page => [page.id, page.path]));
  const nodes = [root];
  while (nodes.length) {
    const node = nodes.pop()!;
    for (const child of node.children ?? []) nodes.push(child);
    for (const ref of node.references ?? []) {
      const page = pages.get(ref.pageRef);
      if (!idPattern.test(ref.pageRef) || !page) invalid("unknown page");
      for (const id of ref.objectIds) {
        if (!idPattern.test(id) || !base.objects.has(JSON.stringify([path, page, id]))) invalid("missing drawing on this page");
      }
    }
  }
}

/** @param base - Current source. @param path - Document path. @param identifier - List NameSpace or TypeID.
 * @returns A checked tree when the tag is declared.
 */
export function readSourceObjectTags(base: SourceBase, path: string, identifier: string): OFDObjectTags | undefined {
  const tags = readSourceCustomTags(base, path);
  const tag = tags.find(item => item.namespace === identifier);
  if (!tag) return undefined;
  if (tags.some(item => item !== tag && (item.namespace === identifier || item.filePath === tag.filePath))) invalid("shared payload");
  const xml = loadCustomXml(base.entries, tag.filePath);
  const namespace = xml.root.namespace;
  if (!namespace || (tag.typeId === undefined && namespace !== identifier)) invalid("namespace mismatch");
  const root = decode(xml.root, namespace);
  validate(base, path, root);
  return { namespace, root };
}

/** @param ref - Identifiers supplied by the caller. @returns Safe XML leaf. */
function reference(ref: OFDObjectReference): string {
  const ids = [ref.pageRef, ...ref.objectIds];
  if (!ref.objectIds.length || !ids.every(id => typeof id === "string" && idPattern.test(id))) invalid("invalid ID");
  return '<ObjectRef PageRef="' + ref.pageRef + '">' + ref.objectIds.join(",") + "</ObjectRef>";
}

/** @param node - Business grouping or leaf. @param depth - Nesting level. @param namespace - Root namespace.
 * @returns Escaped XML with exactly one form of child content.
 */
function encode(node: OFDObjectTagNode, depth: number, namespace: string): string {
  if (depth > 64 || typeof node.name !== "string" || !namePattern.test(node.name) || node.name === "ObjectRef" || !!node.children === !!node.references) {
    invalid("invalid group");
  }
  let attrs = depth ? "" : ' xmlns="' + escapeCustomXml(namespace) + '"';
  for (const [key, value] of Object.entries(node.attributes ?? {})) {
    if (!namePattern.test(key) || key === "xmlns" || typeof value !== "string" || /[\u0000-\u001F]/u.test(value)) invalid("attribute");
    attrs += " " + key + '="' + escapeCustomXml(value) + '"';
  }
  const parts = node.children?.map(child => encode(child, depth + 1, namespace)) ?? node.references!.map(reference);
  return "<" + node.name + attrs + ">" + parts.join("") + "</" + node.name + ">";
}

/** @param base - Current source. @param path - Document path. @param tree - Requested tree.
 * @returns Independently parsed XML with page and drawing ownership confirmed.
 */
export function encodeObjectTags(base: SourceBase, path: string, tree: OFDObjectTags): Uint8Array {
  const text = encode(tree.root, 0, tree.namespace);
  if (/\p{Surrogate}|[\uFFFE\uFFFF]/u.test(text)) invalid("invalid XML character");
  const bytes = new TextEncoder().encode(text);
  if (bytes.length > 4_000_000) invalid("payload too large");
  const parsed = parseSourceXml(bytes, path);
  validate(base, path, decode(parsed.root, tree.namespace));
  return bytes;
}
