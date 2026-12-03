import { Type, type TProperties } from "typebox";
import { maximumWorkbookCustomSortItems, maximumWorkbookSortKeys } from "../data/sort/state";
import { workbookCellTextLimit } from "../model/cell";
import { workbookRows } from "../model/range";
import { defineWorkbookCommand } from "./definition";
import { workbookDataIconSchema } from "./icon-schema";

const column = Type.String({ pattern: "^[A-Za-z]{1,3}$", description: "Column letters within the target, such as B." });
const position = Type.Union([Type.Literal("first"), Type.Literal("last")]);
const color = Type.String({ pattern: "^#[0-9A-Fa-f]{6}$", description: "The cell's exact color in #RRGGBB." });
const scope = Type.Union([Type.Literal("worksheet"), Type.Literal("filter")],
  { description: "Native owner of a saved worksheet sort. Use the scope from the worksheet directory." });
const sortMethod = Type.Optional(Type.Union([Type.Literal("pinYin"), Type.Literal("stroke")],
  { description: "Chinese text collation. Use stroke for stroke order. Pinyin is the default." }));
const customList = Type.Optional(Type.Array(Type.String({ pattern: "^[^,\\r\\n]+$", maxLength: workbookCellTextLimit }),
  { minItems: 1, maxItems: maximumWorkbookCustomSortItems,
    description: "Explicit business order, such as [\"High\", \"Medium\", \"Low\"]. Use asc for the listed order or desc to reverse it. Unlisted values follow the listed ones. Blanks are last." }));

/** @param coordinate - Column label or one-based row number used to read each record's key.
 * @returns Comparison keys shared by both worksheet orientations. */
function sortKeys<Coordinate extends TProperties>(coordinate: Coordinate) {
  return Type.Array(Type.Union([
    Type.Object({ ...coordinate, direction: Type.Union([Type.Literal("asc"), Type.Literal("desc")]), customList }, { additionalProperties: false }),
    Type.Object({ ...coordinate, source: Type.Literal("fill"), color: Type.Union([color, Type.Null()]), position }, { additionalProperties: false }),
    Type.Object({ ...coordinate, source: Type.Literal("font"), color, position }, { additionalProperties: false }),
    Type.Object({ ...coordinate, icon: workbookDataIconSchema, position }, { additionalProperties: false })
  ]), { minItems: 1, maxItems: maximumWorkbookSortKeys });
}

/** Comparison keys and collation accepted by both row sorts and named views. */
export const workbookRowSortCriteriaSchema = Type.Object({
  keys: sortKeys({ column }), caseSensitive: Type.Optional(Type.Boolean()), sortMethod
}, { additionalProperties: false });

/** Sorts authored cell segments through the workbook's reversible position contract. */
export const sortRows = defineWorkbookCommand({
  target: "range", category: "Data",
  description: "Sorts visible rows as records by value or by placing rows with a specified fill or font color first or last. Use null for no fill, which differs from white. Color keys use effective colors, including conditional formatting at the source position. To prioritize a displayed icon, set icon to {set,index} from a formatted cell read, or null for no icon. Hidden rows and native table banding stay in place. For a native table, target its full range or its complete body, keep the header flag consistent with that target, and leave any totals row in place. Cell formatting and relative formulas travel with each record.",
  params: Type.Object({
    ...workbookRowSortCriteriaSchema.properties,
    header: Type.Boolean({ description: "Keep the first row out of the sort." }),
    scope: Type.Optional(Type.Union([Type.Literal("worksheet"), Type.Literal("filter"), Type.Literal("table")],
      { description: "Optional native owner. New sorts default to the native table if present, or to the worksheet filter when its full data area is sorted." })),
  }, { additionalProperties: false, examples: [
    { header: true, keys: [{ column: "B", direction: "asc" }] },
    { header: true, keys: [{ column: "B", direction: "asc", customList: ["High", "Medium", "Low"] }] },
    { header: true, keys: [{ column: "B", source: "fill", color: "#F5B942", position: "first" }] },
    { header: true, keys: [{ column: "B", icon: { set: "3Arrows", index: 0 }, position: "first" }] }
  ] }),
  run({ sort }, { scope, ...options }) { sort({ kind: "apply", options, scope }); }
});

/** Sorts selected column records from left to right in an ordinary worksheet range. */
export const sortColumns = defineWorkbookCommand({
  target: "range", category: "Data",
  description: "Sorts selected columns as records from left to right using one or more worksheet rows as keys. Use this when items run across columns. Target the exact cell rectangle to move, excluding any label columns to keep fixed. Hidden columns stay in place. Each key uses a one-based physical row inside the rectangle. Supports values, effective colors, and conditional icons, using the same key comparison fields as sortRows. Formulas and cell formats travel with each record. Use an ordinary range outside native tables and applied worksheet filters.",
  params: Type.Object({
    keys: sortKeys({ row: Type.Integer({ minimum: 1, maximum: workbookRows, description: "Physical worksheet row number, such as 2 for row 2." }) }),
    caseSensitive: Type.Optional(Type.Boolean()), sortMethod
  }, { additionalProperties: false, examples: [
    { keys: [{ row: 2, direction: "asc" }, { row: 3, direction: "desc" }] },
    { keys: [{ row: 4, source: "fill", color: "#F5B942", position: "first" }] }
  ] }),
  run({ sort }, params) { sort({ kind: "apply", options: { ...params, axis: "column" } }); }
});

/** Reapplies one explicit, previously saved worksheet sort to the current data. */
export const reapplyWorksheetSort = defineWorkbookCommand({
  target: "range", category: "Data",
  description: "Reapply an existing ordinary worksheet sort. Read the value of sorts in document_read's directory. Use that entry's entire target and its scope. This uses the saved direction and keys with the current data, preserving hidden records. Filter visibility is recalculated separately by reapplyWorksheetFilter.",
  params: Type.Object({ scope }, { additionalProperties: false }),
  run({ sort }, { scope }) { sort({ kind: "reapply", scope }); }
});
