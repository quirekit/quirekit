import { XMLValidator } from "fast-xml-parser";
import { OFDSourceError } from "../error";
import { decodeSourceXmlText, peekSourceXmlText } from "./encoding";
import { decodeSourceEntities, sourceTokens } from "./tokens";
import type { SourceAttribute, SourceElement, SourceXml } from "./types";

/** Namespace used by the current OFD base format. */
export const ofdNamespace = "http://www.ofdspec.org/2016";

/** Namespace early producers wrote before the 2016 standard fixed its year suffix; read as the standard one. */
const legacyOFDNamespace = "http://www.ofdspec.org";

/** Declaration of the early OFD namespace, with or without a prefix. */
const legacyDeclaration =
  /(\sxmlns(?::[\p{L}_][\p{L}\p{N}._-]*)?\s*=\s*)(["'])http:\/\/www\.ofdspec\.org\/?\2/gu;

/**
 * @param bytes - Package entry, usually `OFD.xml`.
 * @returns Whether it declares the early OFD namespace.
 */
export function usesLegacySourceNamespace(bytes: Uint8Array | undefined): boolean {
  legacyDeclaration.lastIndex = 0;
  return !!bytes && legacyDeclaration.test(peekSourceXmlText(bytes, 4096));
}

/**
 * Rewrites declarations of the early OFD namespace to the standard one; elements keep their prefixes, so the meaning of
 * the XML does not change.
 * @param bytes - Original OFD XML.
 * @returns The same bytes when nothing declares the early namespace, otherwise the rewritten XML.
 */
export function standardizeSourceNamespace(bytes: Uint8Array): Uint8Array {
  let text: string;

  try {
    text = decodeSourceXmlText(bytes, "");
  } catch {
    return bytes;
  }

  const standard = text.replace(legacyDeclaration, `$1$2${ofdNamespace}$2`);
  return standard === text ? bytes : new TextEncoder().encode(standard);
}

/**
 * @param uri - Declared namespace.
 * @returns The namespace elements are read in, with the legacy OFD one aliased.
 */
function sourceNamespace(uri: string): string {
  return uri === legacyOFDNamespace || uri === `${legacyOFDNamespace}/` ? ofdNamespace : uri;
}

/**
 * Builds a namespace-aware source index without normalizing the underlying XML.
 * @param bytes - Original entry bytes.
 * @param path - Diagnostic package path.
 * @param written - The bytes were serialized by this library's writers from validated XML, so the well-formedness and
 * DTD checks that guard content from other producers are skipped; content read from a package is always checked.
 * @returns The retained source and its element index.
 */
export function parseSourceXml(bytes: Uint8Array, path: string, written = false): SourceXml {
  const text = decodeSourceXmlText(bytes, path);

  if (!written) {
    for (const token of sourceTokens(text)) {
      if (/^<!DOCTYPE\b|^<!ENTITY\b/iu.test(token.raw)) {
        throw new OFDSourceError(`DTD is unsupported: ${path}`);
      }
    }
    if (XMLValidator.validate(text) !== true) {
      throw new OFDSourceError(`Malformed XML: ${path}`);
    }
  }

  // Offsets refer to the retained UTF-16 string, never to a normalized parser output.
  const stack: { element: SourceElement; namespaces: Map<string, string> }[] = [];
  let root: SourceElement | undefined;
  let cursor = 0;
  let count = 0;

  for (const token of sourceTokens(text)) {
    const parent = stack.at(-1);

    if (parent && cursor < token.start) {
      parent.element.text += decodeSourceEntities(
        text.slice(cursor, token.start).replace(/\r\n?/gu, "\n")
      );
      parent.element.textRanges.push({ start: cursor, end: token.start, cdata: false });
    }

    cursor = token.end;

    if (token.raw.startsWith("<![CDATA[")) {
      if (parent) {
        parent.element.text += token.raw.slice(9, -3).replace(/\r\n?/gu, "\n");
        parent.element.textRanges.push({ start: token.start + 9, end: token.end - 3, cdata: true });
      }
      continue;
    }
    if (token.raw.startsWith("<!--") || token.raw.startsWith("<?")) {
      continue;
    }
    if (token.raw.startsWith("</")) {
      const closed = stack.pop()!.element;
      closed.outerEnd = token.end;
      closed.closeAt = token.start;
      continue;
    }
    if (++count > 100_000 || stack.length >= 128) {
      throw new OFDSourceError(`XML structural limit exceeded: ${path}`);
    }

    const name = /^<([^\s/>]+)/u.exec(token.raw)?.[1];

    if (!name) {
      throw new OFDSourceError(`Unsupported XML markup: ${path}`);
    }

    const attributes = new Map<string, SourceAttribute>();

    for (const match of token.raw.matchAll(/([^\s=/<>'"]+)\s*=\s*(["'])(.*?)\2/dgsu)) {
      const range = match.indices![3]!;
      attributes.set(match[1]!, {
        value: decodeSourceEntities(match[3]!.replace(/[\r\n\t]/gu, " ")),
        start: token.start + range[0],
        end: token.start + range[1],
        outerStart: token.start + match.indices![0]![0],
        outerEnd: token.start + match.indices![0]![1]
      });
    }

    const namespaces = new Map(
      parent?.namespaces ?? [["xml", "http://www.w3.org/XML/1998/namespace"]]
    );

    for (const [attribute, value] of attributes) {
      if (attribute === "xmlns") {
        namespaces.set("", sourceNamespace(value.value));
      } else if (attribute.startsWith("xmlns:")) {
        namespaces.set(attribute.slice(6), sourceNamespace(value.value));
      }
    }

    const parts = name.split(":");

    if (parts.length > 2 || (parts.length === 2 && !namespaces.get(parts[0]!))) {
      throw new OFDSourceError(`Unbound XML namespace: ${name}`);
    }
    for (const attribute of attributes.keys()) {
      const prefix = attribute.includes(":") ? attribute.split(":")[0]! : "";
      if (prefix && prefix !== "xmlns" && !namespaces.get(prefix)) {
        throw new OFDSourceError(`Unbound attribute namespace: ${attribute}`);
      }
    }

    const selfClosing = token.raw.endsWith("/>");
    const element: SourceElement = {
      outerStart: token.start,
      outerEnd: token.end,
      closeAt: token.end,
      parent: parent?.element,
      name,
      localName: parts.at(-1)!,
      namespace: namespaces.get(parts.length === 2 ? parts[0]! : "") ?? "",
      attributes,
      children: [],
      text: "",
      textRanges: [],
      insertAt: token.end - (selfClosing ? 2 : 1),
      contentAt: token.end,
      selfClosing
    };

    if (parent) {
      parent.element.children.push(element);
    } else if (root) {
      throw new OFDSourceError(`Multiple XML roots: ${path}`);
    } else {
      root = element;
    }
    if (!selfClosing) {
      stack.push({ element, namespaces });
    }
  }
  if (!root) {
    throw new OFDSourceError(`Missing XML root: ${path}`);
  }
  return { text, root };
}

/**
 * Selects direct children in the standard OFD namespace.
 * @param parent - Source element.
 * @param name - Local name to select.
 * @returns Matching children in source order.
 */
export function sourceChildren(parent: SourceElement, name: string): SourceElement[] {
  return parent.children.filter(
    child => child.namespace === ofdNamespace && child.localName === name
  );
}

/**
 * Selects at most one standard child, rejecting ambiguous singleton structures.
 * @param parent - Source parent.
 * @param name - Standard local name.
 * @returns Matching element, or undefined when absent.
 */
export function sourceChild(parent: SourceElement, name: string): SourceElement | undefined {
  const matches = sourceChildren(parent, name);
  if (matches.length > 1) {
    throw new OFDSourceError(`Duplicate OFD singleton: ${name}`);
  }
  return matches[0];
}
