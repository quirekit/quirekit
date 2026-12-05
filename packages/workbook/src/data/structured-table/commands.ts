import { Type } from "typebox";
import { defineWorkbookCommand } from "../../commands/definition";
import { workbookTableSubtotalCodes } from "./totals";
import type { WorkbookTableAggregation } from "./types";

const aggregations = Object.keys(workbookTableSubtotalCodes) as WorkbookTableAggregation[];

/** Native table operations shared by the workspace and workbook assistant. */
export const workbookStructuredTableCommands = {
  setStructuredTableCalculatedColumns: defineWorkbookCommand({
    target: "range", category: "Structured tables", risk: "policy",
    description: "Set or remove a native table column formula. Query structuredTables for its ID, columns, first data row and existing calculatedFormula. Target a cell in the table. Set a scalar formula as it would appear in the first data row, including =. It fills blank cells on creation, updates cells that use the previous template, and fills new rows. Manually entered values and distinct formulas are kept unless replaceExisting is true. Pass null to stop future filling and retain current cells.",
    params: Type.Object({
      id: Type.String({ minLength: 1, maxLength: 128, description: "Table ID from the structuredTables query." }),
      columns: Type.Array(Type.Object({
        column: Type.String({ pattern: "^[A-Za-z]{1,3}$", description: "Physical worksheet column, for example C." }),
        formula: Type.Union([Type.String({ pattern: "^=", minLength: 2, maxLength: 8192 }), Type.Null()]),
        replaceExisting: Type.Optional(Type.Boolean({ description: "Overwrite all inputs in this column's data rows, including exceptions." }))
      }, { additionalProperties: false }), { minItems: 1, maxItems: 16384 })
    }, { additionalProperties: false, examples: [{ id: "xlsx-table:1", columns: [{ column: "C", formula: "=[@Amount]*2" }] }] }),
    /** @param context - Canonical draft operations. @param options - The column formulas to apply. */
    run(context, options) { context.editStructuredTableCalculatedColumns(options); }
  }),
  convertStructuredTableToRange: defineWorkbookCommand({
    target: "range", category: "Structured tables", risk: "policy",
    description: "Convert one native table into ordinary worksheet cells in place. Keep its data, totals and visible formatting, remove its native filter and sort controls, and replace formulas pointing to this table with normal cell references. Query structuredTables for the table ID and address. Target any A1 cell inside that table and pass its ID as id.",
    params: Type.Object({
      id: Type.String({ minLength: 1, maxLength: 128, description: "Table ID from the structuredTables query." })
    }, { additionalProperties: false, examples: [{ id: "xlsx-table:1" }] }),
    run({ convertStructuredTable }, { id }) { convertStructuredTable(id); }
  }),
  setStructuredTableTotals: defineWorkbookCommand({
    target: "range", category: "Structured tables", risk: "policy",
    description: "Show or hide the totals row of an existing native table, or change its column aggregates. Query structuredTables for the table's ID and range. Target an A1 cell in that table, such as A1, and pass its ID as id. Showing inserts a row within the table's columns. Hiding remembers its formulas and labels. Provide columns with A1 column letters and aggregations such as sum, average or countNums. Aggregates exclude filtered and manually hidden rows.",
    params: Type.Object({
      id: Type.String({ minLength: 1, maxLength: 128, description: "Table ID from the structuredTables query." }),
      visible: Type.Optional(Type.Boolean({ description: "Show or hide its totals row. Omit to edit the visible row." })),
      columns: Type.Optional(Type.Array(Type.Object({
        column: Type.String({ pattern: "^[A-Za-z]{1,3}$", description: "Physical worksheet column, for example B." }),
        aggregation: Type.Union([...aggregations.map(name => Type.Literal(name)), Type.Literal("none")])
      }, { additionalProperties: false }), { minItems: 1, maxItems: 16384 }))
    }, { additionalProperties: false, examples: [{ id: "xlsx-table:1", visible: true, columns: [{ column: "B", aggregation: "sum" }] }] }),
    run({ editStructuredTableTotals }, options) { editStructuredTableTotals(options); }
  }),
  reapplyStructuredTableSort: defineWorkbookCommand({
    target: "range", category: "Structured tables",
    description: "Reapply a stored sort inside one native table and keep its current filters. Query document_read with structuredTables and the table name, then copy the saved sort's exact target and scope. Use the table's ID as tableId. The target excludes the header and totals.",
    params: Type.Object({
      tableId: Type.String({ minLength: 1, maxLength: 128, description: "Stable table ID from the structuredTables query." }),
      scope: Type.Union([Type.Literal("table"), Type.Literal("filter")], { description: "Scope of the saved sort in that table." })
    }, { additionalProperties: false, examples: [{ tableId: "xlsx-table:1", scope: "table" }] }),
    run({ sort }, params) { sort({ kind: "reapplyTable", ...params }); }
  }),
  setStructuredTable: defineWorkbookCommand({
    target: "range", category: "Structured tables",
    description: "Create a native Excel table from a rectangle that includes a first row of unique text headings and at least one data row. Empty headings receive unique Column names. To rename or resize an existing native table, supply its ID from the structuredTables query and target the entire desired rectangle. Keep its header in the same row. Table data stays in the existing cells and bound formulas follow the name.",
    params: Type.Object({
      id: Type.Optional(Type.String({ minLength: 1, maxLength: 128, description: "Existing table identity. Omit to create." })),
      name: Type.Optional(Type.String({ minLength: 1, maxLength: 255, description: "Unique Excel table name. Defaults to the current name or the next Table number." })),
      showFilter: Type.Optional(Type.Boolean({ description: "Show the table's column filter controls." }))
    }, { additionalProperties: false }),
    run({ editStructuredTable }, inputs) { editStructuredTable(inputs); }
  })
};
