import { Type } from "typebox";
import { workbookPivotDisplayLabels } from "./display/model";
import type { WorkbookPivotDisplayMode } from "./display/types";
import { v4 as uuidv4 } from "uuid";
import { defineWorkbookCommand } from "../../commands/definition";
import { workbookCellTextLimit } from "../../model/cell";
import { parseWorkbookRange } from "../../model/range";
import { workbookTableAssemblyParameters } from "../assembly/schema";
import { maximumWorkbookPivotCells, maximumWorkbookPivotFields } from "./cache";
import { maximumWorkbookPivotCalculatedFields, maximumWorkbookPivotFormulaLength } from "./calculated/model";
import { maximumWorkbookPivotDayInterval, workbookPivotDateBoundPattern, workbookPivotDateUnits } from "./calendar/model";
import { workbookPivotTimeBoundPattern } from "./calendar/time";
import { workbookPivotFieldSettingsParameters } from "./field-settings/schema";
import { maximumWorkbookPivotAxisFields, workbookPivotAggregates } from "./model";
import { workbookPivotSlicerCommands } from "./slicer/commands";

const field = Type.Integer({ minimum: 0, maximum: maximumWorkbookPivotFields - 1,
  description: "Zero-based offset within the source header row, independent of worksheet column letters." });
const valueField = Type.Integer({ minimum: 0, maximum: maximumWorkbookPivotFields + maximumWorkbookPivotCalculatedFields - 1,
  description: "Zero-based source column, or source header count plus the calculated field's zero-based position." });
const axis = Type.Array(field, { maxItems: maximumWorkbookPivotAxisFields });
const identifier = Type.String({ description: "Use the stable pivot ID from the workbook directory. Omit for a new PivotTable." });
const scalar = Type.Union([Type.String(), Type.Number(), Type.Boolean(), Type.Null()]);
const groupLevels = [Type.Literal("members"), ...workbookPivotDateUnits.map(unit => Type.Literal(unit))];
const memberLevel = Type.Optional(Type.Integer({ minimum: 1, maximum: maximumWorkbookPivotAxisFields,
  description: "With level members, use the one-based custom grouping level. Omit for the first group field; 2 targets its parent." }));
const memberGrouping = {
  caption: Type.Optional(Type.String({ minLength: 1, maxLength: 255, description: "Name of the generated group field." })),
  groups: Type.Array(Type.Object({
    name: Type.String({ minLength: 1, maxLength: 255 }),
    members: Type.Array(scalar, { minItems: 1, maxItems: maximumWorkbookPivotCells, description: "Exact typed source values belonging to the group." })
  }, { additionalProperties: false }), { minItems: 1, maxItems: maximumWorkbookPivotCells })
};
const resultCaption = Type.Object({ enabled: Type.Boolean(),
  text: Type.String({ maxLength: workbookCellTextLimit, description: "Literal replacement. Use an empty string to show a blank." })
}, { additionalProperties: false });
const summaries = workbookPivotAggregates.map(value => Type.Literal(value));
const relativeModes = (Object.keys(workbookPivotDisplayLabels) as WorkbookPivotDisplayMode[]).filter(mode => mode !== "percentOfParent");
const valueDisplay = Type.Union([
  Type.Object({ mode: Type.Enum(relativeModes) }, { additionalProperties: false }),
  Type.Object({ mode: Type.Literal("percentOfParent"), baseField: field }, { additionalProperties: false })
], { description: "Calculate after summarizing this measure. percentOfRow, percentOfCol and percentOfTotal divide by the corresponding filtered total. percentOfParentRow and percentOfParentCol use the next outer group. percentOfParent requires baseField, a zero-based source field on an axis. index is (value × overall total) / (row total × column total). Omit this setting to display the raw summary." });
const dateBound = Type.String({ pattern: `(?:${workbookPivotDateBoundPattern.source}|${workbookPivotTimeBoundPattern.source})`,
  description: "Inclusive date (YYYY-MM-DD), local timestamp (YYYY-MM-DDTHH:mm:ss), or clock time (HH:mm:ss) for a timeFields entry. A date includes the entire day. Omit to follow the source." });

/** Native PivotTable commands shared by manual editing, the Node SDK, and the central assistant. */
export const workbookPivotCommands = {
  ...workbookPivotSlicerCommands,
  setPivotTable: defineWorkbookCommand({
    target: "range", category: "PivotTables",
    description: "Create or reconfigure a native PivotTable. Target one blank destination cell or the origin of the existing PivotTable. The source includes one row of unique text headers. Row, column and filter fields use zero-based source column offsets. Values can also use calculated fields appended after those source columns. A layout edit on the same source keeps the last refreshed data. Use refreshPivotTable to read new source values.",
    params: Type.Object({
      id: Type.Optional(identifier), name: Type.String({ minLength: 1, maxLength: 255 }),
      source: Type.Object({ sheetId: Type.String({ minLength: 1 }), range: Type.String({ minLength: 1, description: "A1 region including headers." }) },
        { additionalProperties: false }),
      newSheet: Type.Optional(Type.Object({
        name: Type.String({ minLength: 1, maxLength: 31 }),
        id: Type.Optional(Type.String({ minLength: 1 }))
      }, { additionalProperties: false, description: "Create a worksheet after the target worksheet and place the result at A1 as part of the same edit." })),
      rowFields: axis, columnFields: axis,
      values: Type.Array(Type.Object({
        field: valueField, aggregate: Type.Union(summaries, { description: "Use sum for a calculated field." }),
        caption: Type.Optional(Type.String({ minLength: 1, maxLength: 255,
          description: "Custom heading distinct from every source field, calculated field, and other measure. Omit to use the automatic heading." })),
        display: Type.Optional(valueDisplay)
      }, { additionalProperties: false }), { minItems: 1, maxItems: maximumWorkbookPivotAxisFields }),
      calculatedFields: Type.Optional(Type.Array(Type.Object({
        name: Type.String({ minLength: 1, maxLength: 255, description: "Unique field name distinct from source headers." }),
        formula: Type.String({ minLength: 1, maxLength: maximumWorkbookPivotFormulaLength,
          description: "Formula over sums of named source fields or results of other calculated fields. For example, =IFERROR((应收金额-已收金额)/应收金额,0). Wrap field names containing spaces, digits or symbols in single quotes. Scalar arithmetic, comparisons, IF, IFERROR, SUM, ABS and ROUND are supported. Do not use cell addresses, ranges, or named ranges." })
      }, { additionalProperties: false }), { maxItems: maximumWorkbookPivotCalculatedFields,
        description: "Calculated field definitions in append order. For a source with seven fields, the first calculated field uses field 7 in values. Formulas run once for each filtered group or total. Omit to keep the existing definitions on the same source, or pass [] to remove them." })),
      valuesAxis: Type.Optional(Type.Object({
        axis: Type.Union([Type.Literal("row"), Type.Literal("column")]),
        position: Type.Integer({ minimum: 0, maximum: maximumWorkbookPivotAxisFields,
          description: "Number of source grouping fields preceding the Values label on the chosen axis. Use 0 for the beginning or that axis's field count for the end." })
      }, { additionalProperties: false, description: "Place the synthetic Values label for two or more measures. Omit to retain the preference on the same source or to default to the end of the column axis for a new table." })),
      valuesHeaderRow: Type.Optional(Type.Boolean({ description: "Show a Values caption above measure names when the column axis has multiple measures and no grouping fields. Omit to retain the existing native layout." })),
      reportLayout: Type.Optional(Type.Object({
        form: Type.Union([Type.Literal("tabular"), Type.Literal("outline"), Type.Literal("compact")], {
          description: "Tabular shows each row field in a separate column with subtotals below. Outline places parent headings and subtotals before their details. Compact also indents row fields in a shared column."
        }),
        repeatLabels: Type.Boolean({ description: "Repeat item labels in available row and column label positions." })
      }, { additionalProperties: false, description: "Report display layout. Omit to retain the current form." })),
      reportPresentation: Type.Optional(Type.Object({
        blankRows: Type.Optional(Type.Union([Type.Boolean(), Type.Array(Type.Object({
          field, level: Type.Optional(Type.Union(groupLevels)), memberLevel
        }, { additionalProperties: false }), { maxItems: maximumWorkbookPivotAxisFields })], {
          description: "Use true for a blank row after every parent row group, false to remove them, or specify exact row fields. For generated fields also supply the date/time level or members."
        })),
        empty: Type.Optional({ ...resultCaption, description: "Replace empty results. Defaults to an empty display. Disable to reveal native statistics for empty intersections." }),
        error: Type.Optional({ ...resultCaption, description: "Replace a displayed error with a literal. Leave disabled to show the native error." })
      }, { additionalProperties: false, description: "Customize blank rows and result captions. Omitted properties retain their current settings. Caption text never changes the source data or calculation." })),
      filters: Type.Array(Type.Object({
        field, equals: Type.Optional(scalar)
      }, { additionalProperties: false }), { maxItems: maximumWorkbookPivotAxisFields,
        description: "Required. Pass [] for a report without filters. When retaining existing filters, copy them from the PivotTable directory." }),
      subtotals: Type.Optional(Type.Array(Type.Object({
        field, aggregate: Type.Union([Type.Literal("automatic"), ...summaries])
      }, { additionalProperties: false }), { maxItems: maximumWorkbookPivotAxisFields * 2,
        description: "List the row and column fields that show a subtotal. Row subtotals precede details in outline or compact form. Use automatic to follow each measure or select one explicit aggregation, such as average. Omit to retain the existing settings on the same source. An empty array disables subtotals. Grand totals use totalRow and totalColumn independently." })),
      dateGroups: Type.Optional(Type.Array(Type.Object({
        field, units: Type.Array(Type.Union(workbookPivotDateUnits.map(unit => Type.Literal(unit))),
          { minItems: 1, maxItems: workbookPivotDateUnits.length, uniqueItems: true }),
        start: Type.Optional(dateBound), end: Type.Optional(dateBound),
        daysPerGroup: Type.Optional(Type.Integer({ minimum: 1, maximum: maximumWorkbookPivotDayInterval,
          description: "Group consecutive days from the start date in intervals of this size. Valid when days is the only unit." }))
      }, { additionalProperties: false }), { maxItems: maximumWorkbookPivotAxisFields * 2,
        description: "Group date or time fields on the row or column axis. Date fields support years, quarters, months, days, hours, minutes, and seconds. Clock fields listed under timeFields support hours, minutes, and seconds with HH:mm:ss bounds. Combine years with days for daily totals across years. Omit to retain existing grouping on the same source. An empty array removes it." })),
      numberGroups: Type.Optional(Type.Array(Type.Object({
        field, interval: Type.Number({ exclusiveMinimum: 0, description: "Positive width of each group, including decimal values." }),
        start: Type.Optional(Type.Number({ description: "Inclusive lower bound. Omit to use the smallest cached value." })),
        end: Type.Optional(Type.Number({ description: "Inclusive upper bound. Omit to use the largest cached value." }))
      }, { additionalProperties: false }), { maxItems: maximumWorkbookPivotAxisFields * 2,
        description: "Group complete number fields placed on rows or columns in equal intervals. The final group includes its end; outliers have separate groups. Omit to keep existing number grouping on the same source. An empty array removes it." })),
      memberGroups: Type.Optional(Type.Array(Type.Object({
        field, ...memberGrouping,
        showMembers: Type.Optional(Type.Boolean({ description: "Set false to hide the original members while retaining the named grouping levels." })),
        parents: Type.Optional(Type.Array(Type.Object(memberGrouping, { additionalProperties: false }), {
          minItems: 1, maxItems: maximumWorkbookPivotAxisFields - 1,
          description: "Additional grouping levels from the first parent to the outermost, displayed outermost first. List the exact underlying source values of each entire child group assigned to a parent. Unassigned items retain their child label."
        }))
      }, { additionalProperties: false }), { maxItems: maximumWorkbookPivotAxisFields * 2,
        description: "Create named groups of selected source values on the row or column axis. Unassigned values remain separate. Omit to keep existing member groups on the same source. An empty array removes them." })),
      totalRow: Type.Optional(Type.Boolean()), totalColumn: Type.Optional(Type.Boolean()),
      showExpandCollapse: Type.Optional(Type.Boolean({ description: "Display buttons on row and column group labels. This does not change the report's expanded items or its Show Details setting." })),
      showDetails: Type.Optional(Type.Boolean({ description: "Allow creating a detail worksheet from a numeric result cell. Omit to keep the existing preference or enable it for a new PivotTable." }))
    }, { additionalProperties: false }),
    run({ editPivotTable }, { id, source, newSheet, ...layout }) {
      editPivotTable({ kind: "put", options: { ...layout, id: id ?? uuidv4(), source: parseWorkbookRange(source.sheetId, source.range) }, newSheet });
    }
  }),
  setPivotItemExpanded: defineWorkbookCommand({
    target: "range", category: "PivotTables",
    description: "Expand or collapse one item or an entire row or column field in an existing PivotTable. Use its stable ID from pivotTables and target a label cell or its origin. The field must have a subordinate grouping field. A collapsed item keeps its summary, and the source cache is unchanged.",
    params: Type.Object({ id: identifier, field,
      level: Type.Optional(Type.Union(groupLevels, {
        description: "For a generated group, choose its calendar or clock level, or members for the named groups. Omit for a source field or numeric interval."
      })), memberLevel,
      item: Type.Optional(Type.Union([Type.String(), Type.Number(), Type.Boolean(), Type.Null()], {
        description: "Exact typed member, using null for a blank item. Omit to affect every cached member of the field."
      })), expanded: Type.Boolean()
    }, { additionalProperties: false }),
    /** @param context - Workbook transaction for the addressed sheet. @param options - Item or field expansion. */
    run({ editPivotTable }, { id, ...expansion }) { editPivotTable({ kind: "expand", id, expansion }); }
  }),
  setPivotFieldSettings: defineWorkbookCommand({
    target: "range", category: "PivotTables",
    description: "Filter or sort a field of an existing PivotTable. Use its ID from pivotTables and target a field heading or the table origin. A source column outside the row, column and report filter areas accepts only a members filter. Use its zero-based source column index, omit level, and pass typed values with include or exclude mode. Row and column fields also support caption and summary filters or label and summary sorting. Numeric rules evaluate in application order. Pass null to clear a setting and omit properties to preserve them. This recalculates the report from its last refreshed data.",
    params: Type.Object({ id: identifier, field,
      level: Type.Optional(Type.Union(groupLevels, { description: "Use the derived grouping level when targeting a grouped field." })), memberLevel,
      ...workbookPivotFieldSettingsParameters
    }, { additionalProperties: false }),
    /** @param context - Workbook transaction. @param options - Patch for a specific source or grouped field. */
    run({ editPivotTable }, { id, ...change }) { editPivotTable({ kind: "fieldSettings", id, change }); }
  }),
  refreshPivotTable: defineWorkbookCommand({
    target: "range", category: "PivotTables",
    description: "Read current source values for the PivotTable with this ID, recalculate its cells, and replace the native cache in the same revision. The target must be on the sheet containing the PivotTable. Refresh stops if the new result would cover other input.",
    params: Type.Object({ id: identifier }, { additionalProperties: false }),
    run({ editPivotTable }, { id }) { editPivotTable({ kind: "refresh", id }); }
  }),
  showPivotDetails: defineWorkbookCommand({
    target: "range", category: "PivotTables", requires: ["worksheet-edit"],
    description: "Show Details, equivalent to double-clicking a PivotTable value. Create a worksheet with the cached source records behind exactly one numeric result, subtotal or grand total. Read the pivotTables directory for the ID and target the value cell. The native result table includes the original fields and values from the last refresh, filtered by the result's row and column groups and all active PivotTable filters.",
    params: workbookTableAssemblyParameters.showPivotDetails,
    /** @param context - Canonical worksheet assembly writer. @param options - Selected pivot and destination preferences. */
    run({ assembleTable }, options) { assembleTable({ kind: "showPivotDetails", options }); }
  }),
  deletePivotTable: defineWorkbookCommand({
    target: "range", category: "PivotTables", risk: "policy",
    description: "Remove the specified PivotTable and its generated result cells. The target must be on the same worksheet. Source records and surrounding cells are preserved.",
    params: Type.Object({ id: identifier }, { additionalProperties: false }),
    run({ editPivotTable }, { id }) { editPivotTable({ kind: "remove", id }); }
  })
};
