import { Type } from "typebox";
import { workbookCellTextLimit } from "../../model/cell";
import { workbookColumns, workbookRows, workbookTransactionCellLimit } from "../../model/range";
import { workbookPatternFillCandidateLimit, workbookPatternFillColumnLimit } from "./pattern-fill/types";
import { workbookSplitLabelLimit, workbookSplitLabelLength } from "./text-split/labels";

const number = Type.Object({
  decimal: Type.Optional(Type.Union([Type.Literal("dot"), Type.Literal("comma")], { description: "Decimal character, dot by default." })),
  grouping: Type.Optional(Type.Union([Type.Literal("none"), Type.Literal("space"), Type.Literal("dot"), Type.Literal("comma")],
    { description: "Thousands grouping character, none by default." })),
  convertLeadingZeros: Type.Optional(Type.Boolean({ description: "Convert padded numbers that might be identifiers. Defaults to false." }))
}, { additionalProperties: false });
const selectedCells = Type.Object({}, { additionalProperties: false });
const rowComparison = {
  columns: Type.Array(Type.String({ pattern: "^[A-Za-z]{1,3}$" }), {
    minItems: 1, maxItems: workbookColumns, uniqueItems: true, description: "Worksheet column letters making up the key."
  }),
  header: Type.Optional(Type.Boolean({ description: "Whether to skip the first row as headings." })),
  includeHidden: Type.Optional(Type.Boolean({ description: "Include manually hidden and filtered rows." }))
};

/** Text labels kept in output column order. */
export const workbookSplitLabelsSchema = Type.Array(Type.String({ minLength: 1, maxLength: workbookSplitLabelLength }), {
  minItems: 2, maxItems: workbookSplitLabelLimit, uniqueItems: true,
  description: "Exact labels in desired output order. A colon or equals sign after a label introduces its value."
});

/** Parameter metadata shared by cleanup commands and their read-only previews. */
export const workbookCleanupParameters = {
  deduplicateRows: Type.Object({
    ...rowComparison,
    keep: Type.Optional(Type.Union([Type.Literal("first"), Type.Literal("last")])),
    caseSensitive: Type.Optional(Type.Boolean())
  }, { additionalProperties: false }),
  highlightDuplicateRows: Type.Object({
    ...rowComparison,
    caseSensitive: Type.Optional(Type.Boolean({ description: "Compare text with exact case by default. Set false to match case-insensitively." }))
  }, { additionalProperties: false }),
  convertTextToNumbers: number,
  removeCellSpaces: selectedCells,
  convertFormulasToValues: selectedCells,
  highlightInvalidMobileNumbers: selectedCells,
  highlightInvalidCitizenIds: selectedCells,
  extractCitizenIdInfo: Type.Union([
    Type.Object({
      field: Type.Literal("age"),
      asOf: Type.String({ pattern: "^\\d{4}-\\d{2}-\\d{2}$", description: "Reference date for completed years, YYYY-MM-DD." })
    }, { additionalProperties: false }),
    Type.Object({
      field: Type.Union([Type.Literal("birthDate"), Type.Literal("sex"), Type.Literal("division")])
    }, { additionalProperties: false })
  ]),
  fillFromExamples: Type.Object({
    column: Type.String({ pattern: "^[A-Za-z]{1,3}$", description: "Result column letters within the target. Its existing literal values supply the examples." }),
    sourceColumns: Type.Optional(Type.Array(Type.String({ pattern: "^[A-Za-z]{1,3}$" }), {
      minItems: 1, maxItems: workbookPatternFillColumnLimit, uniqueItems: true,
      description: "Source column letters inside the same target rectangle. Defaults to its other columns."
    })),
    header: Type.Optional(Type.Boolean({ description: "Leave the first row out of both examples and results." })),
    includeHidden: Type.Optional(Type.Boolean({ description: "Also process manually hidden and shared-filtered rows." })),
    pattern: Type.Optional(Type.Integer({ minimum: 1, maximum: workbookPatternFillCandidateLimit,
      description: "Select a candidate ID from previewDataCleanup with the same range, revision and options. Required when requiresChoice is true." }))
  }, { additionalProperties: false }),
  splitTextToColumns: Type.Object({
    mode: Type.Union([
      Type.Object({ type: Type.Literal("auto") },
        { additionalProperties: false, description: "Infer a consistent delimiter from representative literal text rows." }),
      Type.Object({
        type: Type.Literal("labels"),
        labels: workbookSplitLabelsSchema
      }, { additionalProperties: false }),
      Type.Object({
        type: Type.Literal("extract"),
        fields: Type.Array(Type.String({ minLength: 1, maxLength: workbookSplitLabelLength }), {
          minItems: 1, maxItems: workbookSplitLabelLimit, uniqueItems: true, description: "Result field names in the user's order."
        }),
        records: Type.Array(Type.Object({
          row: Type.Integer({ minimum: 1, maximum: workbookRows, description: "Absolute one-based row on the selected worksheet." }),
          values: Type.Array(Type.Union([Type.String({ minLength: 1, maxLength: workbookCellTextLimit }), Type.Null()]), {
            minItems: 1, maxItems: workbookSplitLabelLimit,
            description: "One exact substring from this row per field, or null when absent. Quote numbers as strings here."
          })
        }, { additionalProperties: false }), { minItems: 1, maxItems: workbookTransactionCellLimit })
      }, { additionalProperties: false, description: "Take fields from free text using exact substrings and original row numbers." }),
      Type.Object({
        type: Type.Literal("delimited"),
        delimiters: Type.Array(Type.String({ minLength: 1, maxLength: 32 }), { minItems: 1, maxItems: 10, uniqueItems: true }),
        quote: Type.Optional(Type.Union([Type.Literal("double"), Type.Literal("single"), Type.Literal("none")])),
        collapse: Type.Optional(Type.Boolean())
      }, { additionalProperties: false }),
      Type.Object({ type: Type.Literal("fixed"), cuts: Type.Array(Type.Integer({ minimum: 1, maximum: 32_766 }),
        { minItems: 1, maxItems: workbookColumns - 1, uniqueItems: true, description: "Split after these Unicode character positions, from left to right." })
      }, { additionalProperties: false })
    ]),
    columns: Type.Optional(Type.Array(Type.Object({
      column: Type.Integer({ minimum: 0, maximum: workbookColumns - 1 }),
      type: Type.Union([Type.Literal("auto"), Type.Literal("text"), Type.Literal("number"), Type.Literal("dateYmd"),
        Type.Literal("dateMdy"), Type.Literal("dateDmy"), Type.Literal("skip")])
    }, { additionalProperties: false }), { maxItems: workbookColumns })),
    numbers: Type.Optional(number),
    destination: Type.Optional(Type.Object({ sheetId: Type.Optional(Type.String({ minLength: 1, maxLength: 256 })),
      cell: Type.String({ minLength: 2, maxLength: 13 }),
      maxColumns: Type.Optional(Type.Integer({ minimum: 1, maximum: workbookColumns, description: "Reject results wider than this destination." }))
    }, { additionalProperties: false })),
    overwrite: Type.Optional(Type.Boolean({ description: "Replace other populated destination cells after reviewing the affected range." }))
  }, { additionalProperties: false })
};

/** The split preview uses the same settings as the worksheet command. */
export const workbookSplitActionSchema = Type.Object({
  kind: Type.Literal("splitTextToColumns"), options: workbookCleanupParameters.splitTextToColumns
}, { additionalProperties: false });

/** Read-only cleanup request metadata. */
export const workbookCleanupActionSchema = Type.Union([
  Type.Object({ kind: Type.Literal("deduplicateRows"), options: workbookCleanupParameters.deduplicateRows }, { additionalProperties: false }),
  Type.Object({ kind: Type.Literal("highlightDuplicateRows"), options: workbookCleanupParameters.highlightDuplicateRows }, { additionalProperties: false }),
  workbookSplitActionSchema,
  Type.Object({ kind: Type.Literal("convertTextToNumbers"), options: workbookCleanupParameters.convertTextToNumbers }, { additionalProperties: false }),
  Type.Object({ kind: Type.Literal("removeCellSpaces"), options: workbookCleanupParameters.removeCellSpaces }, { additionalProperties: false }),
  Type.Object({ kind: Type.Literal("convertFormulasToValues"), options: workbookCleanupParameters.convertFormulasToValues }, { additionalProperties: false }),
  Type.Object({ kind: Type.Literal("highlightInvalidMobileNumbers"), options: selectedCells }, { additionalProperties: false }),
  Type.Object({ kind: Type.Literal("highlightInvalidCitizenIds"), options: selectedCells }, { additionalProperties: false }),
  Type.Object({ kind: Type.Literal("extractCitizenIdInfo"), options: workbookCleanupParameters.extractCitizenIdInfo }, { additionalProperties: false }),
  Type.Object({ kind: Type.Literal("fillFromExamples"), options: workbookCleanupParameters.fillFromExamples }, { additionalProperties: false })
]);
