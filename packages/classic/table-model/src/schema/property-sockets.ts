import type { WordRevisionPropertySocket } from "@quirekit/classic-revision-contract";
import type { Attrs } from "@quirekit/pm";
import type { WordTableAttrs, WordTableCellAttrs, WordTableRowAttrs } from "../types";

/** Table attributes `w:tblPr` holds, which keep their former value (§17.13.5.34). */
const TABLE_FIELDS = [
  "tableStyle", "styleProperties", "width", "alignment", "tableIndent", "tableLayout", "tableLook", "bidiVisual", "borders", "shading",
  "cellSpacing", "defaultCellMargins", "floating", "styleBandSize"
] as const satisfies readonly (keyof WordTableAttrs)[];

/** Row attributes `w:trPr` holds (§17.13.5.37), the columns skipped around the row aside, which go with the grid. */
const ROW_FIELDS = ["isHeader", "height", "cantSplit", "cellSpacing", "alignment", "conditionalStyle"] as const satisfies readonly (keyof WordTableRowAttrs)[];

/** Table properties a row has other values of, `w:tblPrEx` (§17.13.5.35): the borders are all the model has; a file's others are preserved. */
const ROW_EXCEPTION_FIELDS = ["borders"] as const satisfies readonly (keyof WordTableRowAttrs)[];

/** Cell attributes `w:tcPr` holds (§17.13.5.36), its span and merge aside, which go with the grid. */
const CELL_FIELDS = [
  "width", "borders", "shading", "backgroundColor", "noWrap", "cellMargins", "textDirection", "fitText", "verticalAlign", "hideMark",
  "conditionalStyle"
] as const satisfies readonly (keyof WordTableCellAttrs)[];

/** Properties of tables, their grid (§17.13.5.33), rows and cells that keep a former value when changed with tracking on. */
export const wordTablePropertySockets: readonly WordRevisionPropertySocket[] = [
  { of: "table", nodes: ["wordTable"], fields: TABLE_FIELDS },
  { of: "grid", nodes: ["wordTable"], fields: ["grid"] },
  { of: "row", nodes: ["wordTableRow"], fields: ROW_FIELDS },
  { of: "table", nodes: ["wordTableRow"], fields: ROW_EXCEPTION_FIELDS, restored: restoreRowExceptions },
  { of: "cell", nodes: ["wordTableCell"], fields: CELL_FIELDS }
];

/**
 * Puts the former table properties of a row back.
 *
 * @param _attrs - The row's attributes.
 * @param before - What its record names; `preservation` only when a file had other values of what the model does not have.
 * @returns The attributes to write.
 */
function restoreRowExceptions(_attrs: Attrs, before: Attrs): Attrs {
  return Object.fromEntries([...ROW_EXCEPTION_FIELDS, "preservation"].filter(name => name in before).map(name => [name, before[name]]));
}
