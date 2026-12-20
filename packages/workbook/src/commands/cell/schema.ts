import { Type } from "typebox";
import { workbookCellTextLimit, workbookSpreadsheetErrorCodes } from "../../model/cell";
import { workbookColumns, workbookRows, workbookTransactionCellLimit } from "../../model/range";
import { workbookTextRunSchema } from "../../model/text";
import { workbookCellFormatSchema } from "../../presentation/format";
import { workbookHyperlinkHrefLimit, workbookHyperlinkLimit } from "../../presentation/hyperlink/model";
import { workbookImageAltLimit, workbookImageBase64Limit, workbookImageIdPattern } from "../../presentation/image/asset";

const assetId = Type.String({ pattern: workbookImageIdPattern });
const rowIndex = Type.Integer({ minimum: 0, maximum: workbookRows - 1 });
const columnIndex = Type.Integer({ minimum: 0, maximum: workbookColumns - 1 });
const storedLink = Type.Object({
  row: rowIndex,
  column: columnIndex,
  hyperlink: Type.Object({
    target: Type.Union([
      Type.Object({ kind: Type.Literal("external"), href: Type.String({ minLength: 1, maxLength: workbookHyperlinkHrefLimit }) },
        { additionalProperties: false }),
      Type.Object({ kind: Type.Literal("worksheet"), range: Type.Object({
        sheetId: Type.String({ minLength: 1, maxLength: 200 }),
        startRow: rowIndex, endRow: rowIndex, startColumn: columnIndex, endColumn: columnIndex
      }, { additionalProperties: false }) }, { additionalProperties: false }),
      Type.Object({ kind: Type.Literal("definedName"), nameId: Type.String({ minLength: 1, maxLength: 255 }) }, { additionalProperties: false })
    ]),
    display: Type.Optional(Type.String({ maxLength: workbookCellTextLimit })),
    tooltip: Type.Optional(Type.String({ maxLength: workbookCellTextLimit }))
  }, { additionalProperties: false })
}, { additionalProperties: false });
const literalValue = Type.Union([Type.String({ maxLength: workbookCellTextLimit }), Type.Number(), Type.Boolean()]);
const formulaInput = Type.String({ pattern: "^=", minLength: 2, maxLength: 8_192 });
const expandTable = Type.Optional(Type.Boolean({ description: "Extend an editable native table when writing consecutive rows directly below its current data. Existing columns are retained. Leave declared calculated columns empty to generate their row formulas automatically. The table must have no totals row." }));
const cellInput = Type.Union([
  Type.Null(),
  Type.Object({
    kind: Type.Literal("value"),
    value: literalValue,
    textRuns: Type.Optional(Type.Array(workbookTextRunSchema, { maxItems: workbookCellTextLimit, description: "Optional ordered font runs for a literal text value. The start and exclusive end use UTF-16 code units." }))
  }, { additionalProperties: false }),
  Type.Object({
    kind: Type.Literal("formula"),
    formula: formulaInput
  }, { additionalProperties: false }),
  Type.Object({ kind: Type.Literal("error"), code: Type.Enum(workbookSpreadsheetErrorCodes) }, { additionalProperties: false }),
  Type.Object({ kind: Type.Literal("image"), assetId, alt: Type.Optional(Type.String({ maxLength: workbookImageAltLimit })) }, { additionalProperties: false })
]);

/** Rectangular input matrix shared by cell authoring and clipboard transfers. */
export const workbookCellMatrixSchema = Type.Array(Type.Array(cellInput, { minItems: 1 }), { minItems: 1 });
/** Optional replacement links and registered raster data for cell commands. */
export const workbookCellAttachmentsSchema = {
  imageAssets: Type.Optional(Type.Array(Type.Object({
    id: assetId, mimeType: Type.Union([Type.Literal("image/png"), Type.Literal("image/jpeg")]),
    data: Type.String({ minLength: 4, maxLength: workbookImageBase64Limit, description: "Original local raster bytes encoded in base64 by the host." })
  }, { additionalProperties: false }), { maxItems: 4096 })),
  hyperlinks: Type.Optional(Type.Array(storedLink, { maxItems: workbookHyperlinkLimit,
    description: "Optional replacement links keyed by zero-based row and column offsets in the supplied matrix. An empty array clears the links." }))
};

/** A typed single-cell replacement or a matrix of exact authored cell records. */
export const workbookSetCellsSchema = Type.Union([
  Type.Object({
    value: Type.Union([literalValue, Type.Null()], { description: "Literal text, number or boolean. Null clears the target cell." }),
    expandTable
  }, { additionalProperties: false }),
  Type.Object({ formula: formulaInput, expandTable }, { additionalProperties: false }),
  Type.Object({ cells: workbookCellMatrixSchema, expandTable, ...workbookCellAttachmentsSchema }, { additionalProperties: false })
], { examples: [{ value: 10 }, { formula: "=SUM(A1:A3)" }, { cells: [[{ kind: "value", value: 10 }]] }] });

/** Parameter contract for one revision-bound, optionally sparse paste operation. */
export const workbookPasteSchema = Type.Object({
  cells: Type.Optional(workbookCellMatrixSchema),
  expandTable,
  formats: Type.Optional(Type.Object({
    styles: Type.Array(workbookCellFormatSchema, { minItems: 1, maxItems: workbookTransactionCellLimit, description: "The distinct format patches to apply." }),
    indexes: Type.Array(Type.Array(Type.Union([Type.Null(), Type.Integer({ minimum: 0 })]), { minItems: 1 }),
      { minItems: 1, description: "One row per supplied row. Each entry is a zero-based style index or null to keep the current format." })
  }, { additionalProperties: false })),
  rowOffsets: Type.Optional(Type.Array(rowIndex, { minItems: 1,
    description: "Strictly increasing row offsets from the target start, one per matrix row. Omit for contiguous writes." })),
  columnOffsets: Type.Optional(Type.Array(columnIndex, { minItems: 1, maxItems: workbookColumns,
    description: "Strictly increasing offsets from the left of the target, one per matrix column. Omit for contiguous writes. Cannot expand a table." })),
  source: Type.Optional(Type.Object({
    rows: Type.Array(rowIndex, { minItems: 1, description: "Original zero-based worksheet rows before any transposition." }),
    startColumn: columnIndex,
    transpose: Type.Optional(Type.Boolean())
  }, { additionalProperties: false, description: "Original coordinates for translating relative formula references." })),
  onlyFormulas: Type.Optional(Type.Boolean({ description: "Keep the destination input and link wherever the corresponding source is not a formula." })),
  ...workbookCellAttachmentsSchema
}, { additionalProperties: false });
