import { resolveWordDocumentStyleRegistry } from "../model/theme/context";
import type { Node } from "@quirekit/pm";
import { normalizeWordParagraphCompatibility, projectWordParagraphLayoutFormatting, resolveWordParagraphFormatting, resolveWordDefaultTabInterval } from "@quirekit/classic-paragraph-model";
import { resolveWordStylesNodeTextStyle } from "../extension";
import {
  resolveWordParagraphAppearance,
  resolveWordTableCellParagraphAppearance
} from "../model";
import type { WordParagraphStyleRegistry, WordTableStyleTextLayer } from "../model";
import type { WordParagraphStyleContextToken, WordStylesParagraphModelSemantics } from "./types";
import { containsParagraphTab } from "./tabs";
import { wordStyleTextSignature } from "./text-signature";
import { digestWordStyleRegistry } from "./registry-digest";
import { resolveWordFontSelection } from "./font-selection";

/**
 * Creates Word named-style semantics for a layout engine's paragraph model.
 *
 * Effective formatting is transient layout input; it is never written back to
 * the node, because the registry and the paragraph-local delta remain separate
 * OOXML authorities for editing and round trips.
 *
 * @returns Paragraph semantics resolving style inheritance for layout.
 */
export function createWordStylesParagraphModelSemantics(): WordStylesParagraphModelSemantics {
  const tabPresence = new WeakMap<Node, boolean>();
  return {
    fontSelection: resolveWordFontSelection,
    styleContext: (doc) => {
      const registry = readRegistry(doc);
      const wordDocument = registry !== undefined || Object.prototype.hasOwnProperty.call(doc.attrs, "wordSettings");
      const defaultTabInterval = resolveWordDefaultTabInterval(doc.attrs.wordSettings);
      const compatibility = normalizeWordParagraphCompatibility(doc.attrs.wordParagraphCompatibility);
      const lineFit = { hangTrailingSpaces: compatibility.wrapTrailSpaces !== true,
        compressPunctuation: compatibility.characterSpacingControl === "compressPunctuation"
          || compatibility.characterSpacingControl === "compressPunctuationAndJapaneseKana",
        compressAdjacentPunctuation: compatibility.noPunctuationKerning !== true,
        underlineTrailingSpaces: compatibility.ulTrailSpace === true,
        ...(compatibility.balanceSingleByteDoubleByteWidth === true ? { balanceSpaces: true } : {}) };
      // Applied to legacy layouts only: current-mode documents from Chinese templates carry the flag as well.
      const cellLineGrid = compatibility.adjustLineHeightInTable === true && (compatibility.compatibilityMode ?? 12) < 15;
      return {
        token: wordDocument ? { registry, defaultTabInterval, lineFit, cellLineGrid, solidLines: compatibility.noLeading === true } satisfies WordParagraphStyleContextToken : undefined,
        signature: wordDocument ? `word-paragraph-styles:${digestWordStyleRegistry(registry)}|default-tab:${defaultTabInterval}|line-fit:${JSON.stringify(lineFit)}|cell-grid:${cellLineGrid}|solid:${compatibility.noLeading === true}` : null
      };
    },
    resolveParagraph: (node, context, tableLayer, insideTableCell) => {
      const authority = context.token as WordParagraphStyleContextToken | undefined;
      const registry = authority?.registry;
      const layer = tableLayer as WordTableStyleTextLayer | undefined;
      const direct = resolveWordParagraphFormatting(node.attrs.wordParagraph);
      const appearance = registry === undefined ? undefined : resolveWordParagraphAppearance(registry, direct, layer);
      const resolved = appearance === undefined
        ? layer === undefined ? direct : resolveWordTableCellParagraphAppearance(null, direct, layer).paragraph
        : appearance.paragraph;
      // Word lays out a framed paragraph inside a table cell in the cell's flow.
      const { frame: _cellFrame, ...unframed } = resolved;
      const formatting = insideTableCell === true && resolved.frame !== undefined ? unframed : resolved;
      // PM node identity bounds rescans to changed paragraphs. Plain paragraphs
      // keep undefined tab geometry and remain eligible for retained tail reuse.
      let hasTab = authority === undefined ? false : tabPresence.get(node);
      if (hasTab === undefined) { hasTab = containsParagraphTab(node); tabPresence.set(node, hasTab); }
      // Word paragraphs use document-owned metrics even without a direct delta.
      // Generic paragraphs inside a Word section retain their host's line boxes.
      const wordParagraph = Object.prototype.hasOwnProperty.call(node.attrs, "wordParagraph");
      const projected = projectWordParagraphLayoutFormatting(formatting, (wordParagraph && authority !== undefined) || node.attrs.wordParagraph != null,
        hasTab ? authority?.defaultTabInterval : undefined, wordParagraph ? authority?.lineFit : undefined,
        appearance?.namedStyle.style.id, { numId: resolveEffectiveNumId(node.attrs.wordNumbering, appearance?.namedStyle.numbering?.numId), insideTableCell, solidLines: authority?.solidLines });
      // Table-cell lines ignore the section line grid unless the document adds its pitch to them.
      return insideTableCell === true && authority?.cellLineGrid !== true && projected.snapToGrid !== false
        ? { ...projected, snapToGrid: false, signature: `${projected.signature}|cell-off-grid` } : projected;
    },
    styleTextSignature: (node, context, tableLayer) => {
      const registry = (context.token as WordParagraphStyleContextToken | undefined)?.registry;
      const layer = tableLayer as WordTableStyleTextLayer | undefined;
      if (registry === undefined) return `word-paragraph-style-text:none|${JSON.stringify(layer?.text ?? null)}`;
      return wordStyleTextSignature(node, registry, layer);
    },
    nodeTextStyle: (nodeStyle, node, context, tableLayer) => {
      const registry = (context.token as WordParagraphStyleContextToken | undefined)?.registry;
      const layer = tableLayer as WordTableStyleTextLayer | undefined;
      if (layer?.text == null) return nodeStyle;
      // Without named styles, the table layer is the base below every node style.
      if (registry === undefined) return { ...layer.text, ...nodeStyle };
      if (!Object.prototype.hasOwnProperty.call(node.attrs, "wordParagraph")) return nodeStyle;
      const resolved = resolveWordStylesNodeTextStyle(registry, node.attrs.wordParagraph, layer);
      // The named-style resolver may deliberately remove a default size for
      // the table layer. Do not resurrect it from the earlier node-only pass.
      const retained = { ...nodeStyle };
      delete retained.fontSize; delete retained.fontScale; delete retained.lineHeightScale;
      return { ...retained, ...resolved };
    }
  };
}

/**
 * Reads the active style registry only when the document schema declares it.
 *
 * A document without Word Styles keeps the direct-formatting path; a declared
 * null value resolves to the built-in registry installed by the extension.
 *
 * @param doc - Document node for one layout snapshot.
 * @returns Valid active registry, or undefined outside Word Styles documents.
 */
function readRegistry(doc: Node): WordParagraphStyleRegistry | undefined {
  return Object.prototype.hasOwnProperty.call(doc.attrs, "wordStyleRegistry")
    ? resolveWordDocumentStyleRegistry(doc.attrs)
    : undefined;
}

/**
 * @param direct - Paragraph-local numbering attribute, if any.
 * @param styled - Numbering instance inherited from the paragraph style.
 * @returns Effective numbering instance, or undefined outside a list (`numId="0"` removes it).
 */
function resolveEffectiveNumId(direct: unknown, styled: string | undefined): string | undefined {
  const own = typeof direct === "object" && direct !== null ? (direct as { readonly numId?: unknown }).numId : undefined;
  const numId = typeof own === "string" ? own : styled;
  return numId === undefined || numId === "0" ? undefined : numId;
}
