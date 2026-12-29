import type { QuireClipboardHtmlNode, QuireEditor, QuireMountedEditorView } from "@quirekit/core";
import {
  DOMParser as ProseMirrorDOMParser,
  DOMSerializer,
  Slice,
  type Node as PMNode
} from "@quirekit/pm";
import { resolveQuireClipboardView, rewriteQuireClipboardHtml } from "../hooks";
import { closeQuireIsolatingEnds } from "../isolating";
import { parseSimpleSemanticHtmlSlice } from "./fallback-parse";
import { serializeFragmentToHtmlString } from "./fallback-serialize";
import { sanitizeQuireClipboardHtml } from "./sanitize";
import { readQuireClipboardHtmlFragment } from "./fragment";
import type { QuireClipboardParsedData, QuireClipboardSliceSerializeOptions } from "../types";

/**
 * Serializes a slice as HTML using PM DOMSerializer when possible.
 *
 * @param options - Editor schema, slice, and optional DOM document.
 * @returns HTML fallback string for external editors.
 */
export function serializeQuireClipboardHtml(
  options: QuireClipboardSliceSerializeOptions
): string {
  const ownerDocument = options.ownerDocument ?? getGlobalDocument();

  if (ownerDocument) {
    try {
      const container = ownerDocument.createElement("div");
      const nodes = serializeRecordedFragment(options.editor, options.slice, ownerDocument, container);

      const view = readClipboardView(options);
      if (view) rewriteQuireClipboardHtml({ slice: options.slice, container, nodes }, view);
      return container.innerHTML;
    } catch {
      return serializeFragmentToHtmlString(options.slice.content);
    }
  }

  return serializeFragmentToHtmlString(options.slice.content);
}

/**
 * Serializes a slice and records the DOM produced for each non-text node, in document order.
 *
 * @param editor - Editor whose schema serializes the slice.
 * @param slice - Copied slice.
 * @param ownerDocument - Document creating the detached DOM.
 * @param container - Detached element receiving the HTML.
 * @returns Node and DOM pairs for clipboard HTML owners.
 */
function serializeRecordedFragment(
  editor: QuireEditor, slice: Slice, ownerDocument: Document, container: HTMLElement
): QuireClipboardHtmlNode[] {
  const base = DOMSerializer.fromSchema(editor.state.schema), nodes: { node: PMNode; dom: Node }[] = [];
  const serializer = new DOMSerializer(base.nodes, base.marks);
  const inner = serializer.serializeNodeInner.bind(serializer);
  // Recording before the call keeps parents ahead of their children.
  serializer.serializeNodeInner = (node, options) => {
    if (node.isText) return inner(node, options);
    const entry: { node: PMNode; dom: Node } = { node, dom: ownerDocument.createTextNode("") };
    nodes.push(entry);
    const dom = inner(node, options);
    entry.dom = dom;
    return dom;
  };
  serializer.serializeFragment(slice.content, { document: ownerDocument }, container);
  return nodes;
}

/**
 * @param options - Serialization inputs.
 * @returns View dispatching clipboard props, or undefined for an editor without one.
 */
function readClipboardView(options: QuireClipboardSliceSerializeOptions): QuireMountedEditorView | undefined {
  try {
    const view = resolveQuireClipboardView(options.editor, options.view);
    return typeof view?.someProp === "function" ? view : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Parses sanitized semantic HTML into a slice owned by the editor schema.
 *
 * @param html - Clipboard HTML payload.
 * @param editor - Editor whose schema should parse the payload.
 * @returns Parsed slice, or null when no text content could be recovered.
 */
export function parseQuireClipboardHtml(html: string, editor: QuireEditor): Slice | null {
  return parseQuireClipboardHtmlData(html, editor)?.slice ?? null;
}

/**
 * Retains prepared HTML so feature importers consume the same transformed source.
 * @param html - Raw external clipboard HTML.
 * @param editor - Receiving editor and HTML transform chain.
 * @returns Raw parsed slice and sanitized HTML, or null for empty content.
 */
export function parseQuireClipboardHtmlData(html: string, editor: QuireEditor): QuireClipboardParsedData | null {
  const sanitizedHtml = sanitizeQuireClipboardHtml(
    readQuireClipboardHtmlFragment(transformQuireClipboardHtml(html, editor))
  );

  if (sanitizedHtml.trim().length === 0) {
    return null;
  }

  const domSlice = parseQuireClipboardHtmlWithDom(sanitizedHtml, editor);

  if (domSlice && domSlice.size > 0) {
    return { slice: domSlice, html: sanitizedHtml };
  }

  const slice = parseSimpleSemanticHtmlSlice(sanitizedHtml, editor.state.schema);
  return slice ? { slice, html: sanitizedHtml } : null;
}

/**
 * Runs extension-owned pasted HTML transforms before sanitizer and parser work.
 *
 * @param html - Raw clipboard HTML.
 * @param editor - Editor whose extension chain should transform the HTML.
 * @returns Transformed HTML.
 */
function transformQuireClipboardHtml(html: string, editor: QuireEditor): string {
  let transformedHtml = html;

  editor.someProp("transformPastedHTML", (transform) => {
    const transformHTML = transform as (html: string, view?: unknown) => string;
    transformedHtml = transformHTML(transformedHtml, editor.view);

    return true;
  });

  return transformedHtml;
}

/**
 * Parses HTML with browser DOMParser and PM DOMParser when available.
 *
 * @param html - Sanitized clipboard HTML.
 * @param editor - Editor whose schema should parse the payload.
 * @returns Parsed slice, or null when DOM parsing is unavailable or incompatible.
 */
function parseQuireClipboardHtmlWithDom(
  html: string,
  editor: QuireEditor
): Slice | null {
  const BrowserDOMParser = getGlobalDomParser();

  if (!BrowserDOMParser) {
    return null;
  }

  try {
    const dom = new BrowserDOMParser().parseFromString(html, "text/html");

    return closeQuireIsolatingEnds(ProseMirrorDOMParser.fromSchema(editor.state.schema).parseSlice(dom.body, {
      preserveWhitespace: true
    }));
  } catch {
    return null;
  }
}

/**
 * Reads the ambient DOM document when running in a browser.
 *
 * @returns Browser document, or null in non-DOM runtimes.
 */
function getGlobalDocument(): Document | null {
  return typeof document === "undefined" ? null : document;
}

/**
 * Reads the ambient DOMParser constructor when running in a browser.
 *
 * @returns Browser DOMParser constructor, or null in non-DOM runtimes.
 */
function getGlobalDomParser(): typeof DOMParser | null {
  return typeof DOMParser === "undefined" ? null : DOMParser;
}
