import { closeQuireIsolatingEnds } from "@quirekit/clipboard";
import type { QuireClipboardResourcePasteContribution, QuireClipboardResourcePasteContext } from "@quirekit/core";
import { DOMParser as PMDOMParser, Slice, type TagParseRule } from "@quirekit/pm";
import { resolveWordNumberingRegistry } from "../model";
import { normalizeWordHtmlLists } from "./normalize";

/**
 * Prepares external HTML lists for the existing atomic clipboard transaction.
 * @param context - Selected rich HTML, target schema, slice and resource authority.
 * @param paragraphTypes - Paragraph types owned by this numbering extension.
 * @returns Canonical list content and its registry mutation, or null for other paste routes.
 */
export function prepareWordHtmlListPaste(
  context: QuireClipboardResourcePasteContext, paragraphTypes: readonly string[]
): QuireClipboardResourcePasteContribution | null {
  const { editor, html } = context, schema = editor.state.schema;
  if (!html || context.resources.length || schema.nodes.bulletList || schema.nodes.orderedList
    || !paragraphTypes.includes("paragraph") || typeof DOMParser === "undefined") return null;
  const document = new DOMParser().parseFromString(html, "text/html");
  if (!document.querySelector("ul,ol")) return null;
  const normalized = normalizeWordHtmlLists(document, resolveWordNumberingRegistry(editor.state.doc.attrs.wordNumberingRegistry));
  const base = PMDOMParser.fromSchema(schema);
  const parser = new PMDOMParser(schema, base.rules.map(rule => {
    if (typeof rule.tag !== "string" || !("node" in rule) || rule.node !== "paragraph") return rule;
    const tagRule = rule as TagParseRule;
    return { ...tagRule,
      /** @param element - Detached source paragraph. @returns Existing schema attributes with the exact list reference. */
      getAttrs(element: HTMLElement) {
        const attrs = tagRule.getAttrs ? tagRule.getAttrs(element) : tagRule.attrs;
        if (attrs === false || !normalized.paragraphs.has(element)) return attrs ?? null;
        return { ...attrs, wordNumbering: normalized.paragraphs.get(element) };
      }
    };
  }));
  const parsed = closeQuireIsolatingEnds(parser.parseSlice(document.body, { preserveWhitespace: true }));
  if (!parsed.size) return null;
  // Closed list boundaries retain paragraph numbering when pasted into an
  // empty receiving paragraph instead of merging away its first item's attrs.
  const slice = new Slice(parsed.content, parsed.content.firstChild?.attrs.wordNumbering ? 0 : parsed.openStart,
    parsed.content.lastChild?.attrs.wordNumbering ? 0 : parsed.openEnd);
  return { slice, apply: transaction => { transaction.setDocAttribute("wordNumberingRegistry", normalized.registry); } };
}
