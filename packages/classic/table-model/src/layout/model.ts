import { createWordTableMap } from "../map";
import { createWordTableDocumentStyleSignature, createWordTableStyleRegistrySignature, readWordTableDocumentStyleRegistry, resolveWordTableChildCellStyleLayer } from "../style";
import type { WordTableMap } from "../map/types";
import { WordTableSelection } from "../selection";
import { usesLegacyWordTableOrigin } from "./compatibility";
import { createQuireTableSourceFromWordMap } from "./source/read";
import { applyWordTableUprightPlacement, isWordTableInVerticalSection, readWordVerticalSectionSignature } from "./upright";
import type { WordTableAttributeImpact, WordTableLayoutContextToken, WordTableLayoutModel } from "./types";

/** Table, row and cell attributes that alter semantic grid identity. */
const structuralAttributes = new Set([
  "grid", "gridBefore", "gridAfter", "colspan", "gridSpan", "rowspan", "vMerge", "hMerge"
]);

/** Attributes whose earliest dependent product is narrower than full table style. */
const narrowAttributeImpacts: ReadonlyMap<string, WordTableAttributeImpact> = new Map([
  ["borders", "border-style"], ["height", "row-layout"], ["cellMargins", "cell-layout"], ["noWrap", "cell-layout"]
]);

/**
 * Creates Word table semantics for a layout engine's table model.
 *
 * The engine keeps grid layout, caching and cell content collection; this
 * model owns the Word grid map, table-style resolution and OOXML-to-pixel
 * normalization of table, row and cell properties.
 *
 * @returns Table model for `wordTable` nodes.
 */
export function createWordTableLayoutModel(): WordTableLayoutModel {
  return {
    tableNodeType: "wordTable",
    cellNodeType: "wordTableCell",
    styleContext: (doc) => {
      const registry = readWordTableDocumentStyleRegistry(doc);
      const legacyOrigin = usesLegacyWordTableOrigin(doc.attrs);
      const signature = registry === undefined ? null : createWordTableStyleRegistrySignature(registry);
      const styleSignature = createWordTableDocumentStyleSignature(doc) ?? null;
      // Null keeps documents without styles, vertical sections or the legacy origin on the unkeyed block cache.
      const placement = (legacyOrigin ? ":legacy-origin" : "") + readWordVerticalSectionSignature(doc);
      return {
        token: { document: doc, registry, legacyOrigin } satisfies WordTableLayoutContextToken,
        signature: legacyOrigin ? `${signature ?? ""}:legacy-origin` : signature,
        blockSignature: styleSignature === null && placement === "" ? null : (styleSignature ?? "") + placement
      };
    },
    map: (table) => createWordTableMap(table),
    source: (request) => {
      const context = request.styleContext.token as WordTableLayoutContextToken | undefined;
      const source = createQuireTableSourceFromWordMap({
        tableId: request.tableId,
        tableRange: request.tableRange,
        tableNode: request.tableNode,
        tableMap: request.map as WordTableMap,
        tableStyleRegistry: context?.registry,
        ...resolveTablePlace(context, request.tableRange.from)
      });
      return context !== undefined && isWordTableInVerticalSection(context.document, request.tableRange.from)
        ? applyWordTableUprightPlacement(source) : source;
    },
    cellStyleLayer: (doc, table, childPath) => resolveWordTableChildCellStyleLayer(doc, table, childPath),
    attributeImpact: (attribute) => structuralAttributes.has(attribute)
      ? "structure"
      : narrowAttributeImpacts.get(attribute) ?? "style",
    semanticCellAt: (map, relativeCellPos) => (map as WordTableMap).findSemanticCell(relativeCellPos),
    isContinuationCell: (cell) => cell.attrs.vMerge === "continue",
    createCellSelection: (doc, cells) => WordTableSelection.create(doc, { ...cells, mode: "cell" })
  };
}

/**
 * Finds where a table stands by walking its ancestors rather than scanning the document.
 * @param context - Document of the table, absent for tables laid out on their own.
 * @param position - Start of the table node.
 * @returns Whether it lines up by its cell text, and whether it stays in the text flow.
 */
function resolveTablePlace(context: WordTableLayoutContextToken | undefined, position: number): { readonly legacyOrigin: boolean; readonly inFlow: boolean } {
  if (context === undefined || position > context.document.content.size) return { legacyOrigin: false, inFlow: false };
  const resolved = context.document.resolve(position);
  let nested = false;
  for (let depth = resolved.depth; depth > 0; depth--) {
    const node = resolved.node(depth);
    nested ||= node.type.name === "wordTableCell";
    // Notes have no page area for a floating table to be placed in or for text to wrap around.
    if (node.type.name === "wordStory") {
      return { legacyOrigin: context.legacyOrigin && !nested, inFlow: node.attrs.kind === "footnote" || node.attrs.kind === "endnote" };
    }
  }
  return { legacyOrigin: context.legacyOrigin && !nested, inFlow: false };
}
