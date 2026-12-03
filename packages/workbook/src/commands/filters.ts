import { Type } from "typebox";
import { maximumWorkbookFilterColors } from "../data/colors";
import { maximumWorkbookFilterIcons } from "../data/icons";
import { workbookAdvancedFilterProperties } from "../data/filter/advanced/schema";
import { workbookRelativeDatePresets } from "../data/types";
import { defineWorkbookCommand } from "./definition";
import { workbookDataIconSchema } from "./icon-schema";
import { workbookRows } from "../model/range";

const values = Type.Object({
  kind: Type.Literal("values"),
  values: Type.Array(Type.String({ minLength: 1, maxLength: 32767 }), { maxItems: 10_000, description: "Spreadsheet values as text, for example 12 or TRUE. Choose blanks separately." }),
  blanks: Type.Boolean(),
  dates: Type.Optional(Type.Array(Type.String({ pattern: "^\\d{4}(?:-\\d{2}(?:-\\d{2})?)?$",
    description: "Calendar group in YYYY, YYYY-MM or YYYY-MM-DD form, for example 2026-01." }), { maxItems: 10_000 }))
}, { additionalProperties: false });
const rank = Type.Object({
  kind: Type.Literal("rank"),
  order: Type.Union([Type.Literal("top"), Type.Literal("bottom")]),
  unit: Type.Union([Type.Literal("items"), Type.Literal("percent")]),
  count: Type.Number({ exclusiveMinimum: 0, maximum: workbookRows,
    description: "An integer item count or a percentage no greater than 100." })
}, { additionalProperties: false });
const relativeDate = Type.Object({
  kind: Type.Literal("relativeDate"),
  preset: Type.Enum(workbookRelativeDatePresets, { description: "A calendar period such as today, thisWeek (Sunday through Saturday), or lastMonth." })
}, { additionalProperties: false });
const rgb = Type.String({ pattern: "^#[0-9A-Fa-f]{6}$", description: "Opaque color as #RRGGBB." });
const fill = Type.Union([rgb, Type.Null({ description: "Matches cells without a fill. White is #FFFFFF." })]);
const colorKind = Type.Literal("color");
const fillSource = Type.Literal("fill");
const fontSource = Type.Literal("font");
const colorArray = { minItems: 1, maxItems: maximumWorkbookFilterColors };
const color = Type.Union([
  Type.Object({ kind: colorKind, source: fillSource, color: fill }, { additionalProperties: false }),
  Type.Object({ kind: colorKind, source: fontSource, color: rgb }, { additionalProperties: false }),
  Type.Object({ kind: colorKind, source: fillSource, colors: Type.Array(fill, colorArray) }, { additionalProperties: false }),
  Type.Object({ kind: colorKind, source: fontSource, colors: Type.Array(rgb, colorArray) }, { additionalProperties: false })
]);
const icon = Type.Object({ kind: Type.Literal("icon"),
  icons: Type.Array(workbookDataIconSchema, { minItems: 1, maxItems: maximumWorkbookFilterIcons })
}, { additionalProperties: false });
const custom = Type.Object({
  kind: Type.Literal("custom"), join: Type.Union([Type.Literal("all"), Type.Literal("any")]),
  conditions: Type.Array(Type.Object({
    operator: Type.Union([Type.Literal("eq"), Type.Literal("ne"), Type.Literal("gt"), Type.Literal("gte"), Type.Literal("lt"), Type.Literal("lte")]),
    value: Type.String({ maxLength: 255, description: "Numeric literal or text pattern. For text equality use * and ? as wildcards and ~ to escape them." })
  }, { additionalProperties: false }), { minItems: 1, maxItems: 2 })
}, { additionalProperties: false });
const filter = { target: "range", category: "Data" } as const;
const empty = Type.Object({}, { additionalProperties: false });
/** Validated column conditions for native filters and saved filter definitions. */
export const workbookFilterColumnsSchema = Type.Array(Type.Object({
  column: Type.String({ pattern: "^[A-Za-z]{1,3}$", description: "Column letters within the target range." }),
  rule: Type.Union([values, custom, rank, color, relativeDate, icon])
}, { additionalProperties: false }), { maxItems: 64 });
const tableId = Type.String({ minLength: 1, maxLength: 128, description: "Editable table ID from the structuredTables query." });
const colorExample = { column: "D", rule: { kind: "color", source: "fill", colors: [null, "#FFAA33"] } };
const iconExample = { column: "D", rule: { kind: "icon", icons: [{ set: "3Arrows", index: 0 }, null] } };
const dateExample = { column: "A", rule: { kind: "relativeDate", preset: "thisWeek" } };
const followUsedRows = Type.Boolean({ description: "Whether this filter range includes later used rows across blanks. False keeps the current end row fixed." });

/** Controls worksheet and native table AutoFilter through their respective owners. */
export const workbookFilterCommands = {
  setAdvancedWorksheetFilter: defineWorkbookCommand({
    ...filter,
    readsCalculatedValues: true,
    description: "Filter a worksheet list in place using a separate criteria range on the same sheet. Target the full list including its first header row. Use matching header names for values or comparison text such as >=100, =East, or *East. Under a blank or unmatched heading, enter a real formula relative to the first record, such as =B2>C2. Only logical TRUE matches. Conditions in the same row are AND, different rows are OR. Optional uniqueOnly keeps first occurrences. Reapply with reapplyWorksheetFilter and restore visibility with clearWorksheetFilter.",
    params: Type.Object(workbookAdvancedFilterProperties, { additionalProperties: false, examples: [{ criteria: "F1:H3", uniqueOnly: true }] }),
    /** @param context - Native worksheet filtering. @param options - Criteria range and duplicate handling. */
    run({ filter }, options) { filter({ kind: "advanced", options }); }
  }),
  setWorksheetFilter: defineWorkbookCommand({
    ...filter,
    description: "Creates a worksheet filter or replaces all its column criteria and recomputes hidden rows. An empty columns list clears every criterion. To include records after blank rows while keeping existing criteria and hidden rows, call setWorksheetFilterFollow instead. The first target row is the header. All supplied column rules must match. For relative dates, use kind relativeDate and its preset, such as thisWeek. Other rules support values, calendar groups, comparisons, ranks, colors and conditional icons. Use kind icon with icons containing {set,index} or null for no icon. Supply color for a single effective fill or font or colors for any choice from that source. Use null for no fill.",
    params: Type.Object({ columns: workbookFilterColumnsSchema }, {
      additionalProperties: false, examples: [{ columns: [dateExample] }, { columns: [colorExample] }, { columns: [iconExample] }]
    }),
    run({ filter }, { columns }) { filter({ kind: "set", columns }); }
  }),
  setWorksheetFilterFollow: defineWorkbookCommand({
    ...filter,
    description: "Include records after blank rows in an existing worksheet filter and automatically extend it on later entries. Keeps all column criteria and the last applied hidden rows. Target the exact current autoFilter range from the worksheet directory. Set followUsedRows to true to extend through the latest used row or to false to hold the current boundary. Use reapplyWorksheetFilter on the updated range only when visibility should be recalculated.",
    params: Type.Object({ followUsedRows }, { additionalProperties: false, examples: [{ followUsedRows: true }] }),
    run({ filter }, { followUsedRows }) { filter({ kind: "follow", followUsedRows }); }
  }),
  reapplyWorksheetFilter: defineWorkbookCommand({
    ...filter, params: empty, readsCalculatedValues: true,
    description: "Reevaluates the active filter on the target worksheet using the latest values, formatting and current host date.",
    run({ filter }) { filter({ kind: "reapply" }); }
  }),
  clearWorksheetFilter: defineWorkbookCommand({
    ...filter, params: empty,
    description: "Clears every criterion on the target worksheet. For an ordinary filter, keep the filter range; remove an in-place advanced filter. Keeps manually hidden rows.",
    run({ filter }) { filter({ kind: "clear" }); }
  }),
  removeWorksheetFilter: defineWorkbookCommand({
    ...filter, params: empty,
    description: "Disables the target worksheet's filter and restores rows hidden by it. Keeps manually hidden rows.",
    run({ filter }) { filter({ kind: "remove" }); }
  }),
  setStructuredTableFilter: defineWorkbookCommand({
    ...filter,
    description: "Replace the column filter conditions on one native table with filter buttons. Read its ID, sheetId and filterRange from the structuredTables query. Set target to {sheetId, range: filterRange}, including the header and excluding any totals row. Set params.id to the table ID. Conditions across columns all apply. Use kind relativeDate and a preset for today's date or other relative periods. Use color for one effective fill or font, including conditional formatting, or colors to match any choice of that source. Use null for no fill. For conditional icons use kind icon and an icons list of {set,index} entries or null (no icon). An empty columns list clears every condition on this table.",
    params: Type.Object({ id: tableId, columns: workbookFilterColumnsSchema },
      { additionalProperties: false, examples: [{ id: "xlsx-table:1", columns: [dateExample] }, { id: "xlsx-table:1", columns: [colorExample] }] }),
    run({ filter }, { id, columns }) { filter({ kind: "set", columns }, id); }
  }),
  reapplyStructuredTableFilter: defineWorkbookCommand({
    ...filter,
    description: "Reapply a native table's saved conditions with the latest values, formatting and current host date. Use its editable ID and exact filterRange from the structuredTables query.",
    params: Type.Object({ id: tableId }, { additionalProperties: false }),
    run({ filter }, { id }) { filter({ kind: "reapply" }, id); }
  }),
  clearStructuredTableFilter: defineWorkbookCommand({
    ...filter,
    description: "Clear all column conditions for one native table, leaving its filter buttons and other row hiding in place. Use its editable ID and exact filterRange from the structuredTables query.",
    params: Type.Object({ id: tableId }, { additionalProperties: false }),
    run({ filter }, { id }) { filter({ kind: "clear" }, id); }
  })
};
