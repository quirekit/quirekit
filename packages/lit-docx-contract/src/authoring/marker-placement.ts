import type { DocxMarkerPlacement } from "./types.js";

const PLACEMENTS = new Set<string>(["before", "after", "row-before", "row-after", "table-before", "table-after"]);

/** Placement of a marker that stood inside the code of the field that follows it, after the field's begin marker. */
const FIELD_CODE = "field-code";

/**
 * Reads where a zero-width range marker (bookmark, comment or permission boundary) stood
 * in the source when it was moved: beside the paragraph, between the cells of a row,
 * between the rows of a table, or inside the code of the field that follows it.
 *
 * @param attrs - LitAST marker attributes.
 * @returns The placement, or null for a marker that sat inside its paragraph.
 */
export function readMarkerPlacement(attrs: unknown): DocxMarkerPlacement | null {
  if (attrs === null || typeof attrs !== "object") return null;
  const record = attrs as Record<string, unknown>;
  if (record._fieldCode === "after-begin") return FIELD_CODE;
  const side = record._blockLevel;
  if (side !== "before" && side !== "after") return null;
  const scope = record._blockScope;
  return scope === "row" || scope === "table" ? `${scope}-${side}` : side;
}

/**
 * Builds the LitAST marker attributes that write a marker back where it stood.
 *
 * @param placement - Canonical placement, as recorded by a consumer.
 * @returns `_blockLevel` and, outside a block container, `_blockScope`; `_fieldCode` inside a field's code; empty for
 *   anything else.
 */
export function markerPlacementAttrs(placement: unknown): Readonly<Record<string, string>> {
  if (placement === FIELD_CODE) return { _fieldCode: "after-begin" };
  if (typeof placement !== "string" || !PLACEMENTS.has(placement)) return {};
  const [scope, side] = placement.includes("-") ? placement.split("-") : [undefined, placement];
  return scope === undefined ? { _blockLevel: side! } : { _blockLevel: side!, _blockScope: scope };
}
