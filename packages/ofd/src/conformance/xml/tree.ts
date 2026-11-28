import { XMLParser, XMLValidator } from "fast-xml-parser";
import type { XmlAttribute, XmlElement, XmlNode, XmlParseResult } from "./types";

const xmlNamespace = "http://www.w3.org/XML/1998/namespace";
const xmlnsNamespace = "http://www.w3.org/2000/xmlns/";

const parser = new XMLParser({
  preserveOrder: true,
  ignoreAttributes: false,
  attributeNamePrefix: "",
  parseTagValue: false,
  parseAttributeValue: false,
  trimValues: false,
  processEntities: false,
  ignoreDeclaration: true,
  ignorePiTags: true,
  commentPropName: "#comment",
  cdataPropName: "#cdata"
});

/** Raw ordered node shape produced by fast-xml-parser in preserve-order mode. */
type RawNode = Record<string, unknown>;

/**
 * Parses XML text into a namespace-resolved element tree.
 *
 * The parser only tokenizes; entity decoding and namespace resolution happen
 * here so that undeclared prefixes and unknown entities surface as errors.
 *
 * @param text - Complete XML document text.
 * @returns The root element, or the well-formedness errors that prevented one.
 */
export function parseXmlTree(text: string): XmlParseResult {
  const source = text.startsWith("﻿") ? text.slice(1) : text;
  const wellFormed = XMLValidator.validate(source);

  if (wellFormed !== true) {
    return { errors: [`第 ${wellFormed.err.line} 行：${wellFormed.err.msg}`] };
  }

  const errors: string[] = [];
  const raw = parser.parse(source) as RawNode[];
  const roots = raw.filter(node => elementName(node) !== undefined);

  if (roots.length !== 1) {
    return { errors: ["文档必须恰好有一个根元素"] };
  }

  const root = buildElement(roots[0]!, new Map([["xml", xmlNamespace]]), errors);
  return errors.length > 0 ? { root, errors } : { root, errors: [] };
}

/**
 * Builds one element and its descendants with inherited namespace bindings.
 *
 * @param node - Raw ordered parser node of an element.
 * @param inherited - Prefix bindings in scope at the parent.
 * @param errors - Mutable sink for decoding and namespace errors.
 * @returns Resolved element.
 */
function buildElement(
  node: RawNode,
  inherited: ReadonlyMap<string, string>,
  errors: string[]
): XmlElement {
  const qname = elementName(node)!;
  const rawAttributes = (node[":@"] ?? {}) as Record<string, string>;
  const scope = new Map(inherited);

  for (const [name, value] of Object.entries(rawAttributes)) {
    if (name === "xmlns") {
      scope.set("", decodeEntities(value, errors));
    } else if (name.startsWith("xmlns:")) {
      scope.set(name.slice(6), decodeEntities(value, errors));
    }
  }

  const name = resolveName(qname, scope, true, errors);
  const attributes: XmlAttribute[] = Object.entries(rawAttributes).map(([attributeName, value]) => {
    const resolved =
      attributeName === "xmlns" || attributeName.startsWith("xmlns:")
        ? { namespace: xmlnsNamespace, local: attributeName }
        : resolveName(attributeName, scope, false, errors);
    return { ...resolved, qname: attributeName, value: decodeEntities(value, errors) };
  });
  const children: XmlNode[] = [];

  for (const child of (node[qname] ?? []) as RawNode[]) {
    if ("#text" in child) {
      children.push({ kind: "text", value: decodeEntities(String(child["#text"]), errors) });
    } else if ("#cdata" in child) {
      children.push({ kind: "text", value: cdataText(child) });
    } else if (elementName(child) !== undefined) {
      children.push(buildElement(child, scope, errors));
    }
  }
  return { kind: "element", ...name, qname, attributes, children };
}

/**
 * Returns the element name key of a raw ordered node.
 *
 * @param node - Raw ordered parser node.
 * @returns Qualified element name, or undefined for text, comments and CDATA.
 */
function elementName(node: RawNode): string | undefined {
  return Object.keys(node).find(
    key => key !== ":@" && !key.startsWith("#") && !key.startsWith("?")
  );
}

/**
 * Resolves a qualified name against in-scope prefix bindings.
 *
 * @param qname - Qualified name as written.
 * @param scope - Prefix bindings, where the empty prefix is the default namespace.
 * @param element - Whether the default namespace applies (it does not for attributes).
 * @param errors - Mutable sink for undeclared prefixes.
 * @returns Namespace URI and local name.
 */
function resolveName(
  qname: string,
  scope: ReadonlyMap<string, string>,
  element: boolean,
  errors: string[]
): {
  readonly namespace: string;
  readonly local: string;
} {
  const colon = qname.indexOf(":");
  if (colon < 0) {
    return { namespace: element ? (scope.get("") ?? "") : "", local: qname };
  }

  const prefix = qname.slice(0, colon);
  const namespace = scope.get(prefix);

  if (namespace === undefined) {
    errors.push(`前缀 "${prefix}" 未声明命名空间（${qname}）`);
  }
  return { namespace: namespace ?? `urn:undeclared:${prefix}`, local: qname.slice(colon + 1) };
}

/**
 * Joins the text of a CDATA section, which is never entity-decoded.
 *
 * @param node - Raw CDATA node.
 * @returns Literal section text.
 */
function cdataText(node: RawNode): string {
  return ((node["#cdata"] ?? []) as RawNode[]).map(part => String(part["#text"] ?? "")).join("");
}

/**
 * Decodes the five predefined XML entities and numeric character references.
 *
 * @param value - Raw text or attribute value.
 * @param errors - Mutable sink for references XML does not define.
 * @returns Decoded value.
 */
function decodeEntities(value: string, errors: string[]): string {
  return value.replace(/&([^;&\s]*);/gu, (match, body: string) => {
    const named: Record<string, string> = { lt: "<", gt: ">", amp: "&", quot: '"', apos: "'" };
    if (body in named) {
      return named[body]!;
    }

    const code = body.startsWith("#x")
      ? Number.parseInt(body.slice(2), 16)
      : body.startsWith("#")
        ? Number.parseInt(body.slice(1), 10)
        : Number.NaN;

    if (Number.isInteger(code) && code >= 0 && code <= 0x10ffff) {
      return String.fromCodePoint(code);
    }

    errors.push(`XML 未定义的实体引用 ${match}`);
    return match;
  });
}
