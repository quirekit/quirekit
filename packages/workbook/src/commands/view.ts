import { Type } from "typebox";
import { parseWorkbookColumn, parseWorkbookRange, workbookColumns, workbookRows } from "../model/range";
import { workbookTextRunSchema } from "../model/text";
import { maximumWorkbookPrintBreaks, parseWorkbookPrintBreak } from "../presentation/print/breaks";
import { maximumWorkbookFirstPageNumber, maximumWorkbookPrintSectionLength } from "../presentation/print/page-text";
import { maximumWorkbookPrintAreas, parseWorkbookPrintArea, parseWorkbookPrintTitles, workbookPrintPaperSizes } from "../presentation/print/settings";
import type { WorkbookPrintPaper } from "../presentation/print/types";
import { workbookImageIdPattern } from "../presentation/image/asset";
import { maximumWorkbookNamedViewFilters, maximumWorkbookNamedViewNameLength, workbookNamedViewIdPattern } from "../presentation/view/named/settings";
import { maximumWorkbookZoomPercent, minimumWorkbookZoomPercent } from "../presentation/view/settings";
import { workbookCellAttachmentsSchema } from "./cell/schema";
import { defineWorkbookCommand, defineWorkbookWholeCommand } from "./definition";
import { workbookFilterColumnsSchema } from "./filters";
import { workbookRowSortCriteriaSchema } from "./sort";

/** Changes saved worksheet settings through the same history as cell and directory edits. */
export const setWorksheetView = defineWorkbookCommand({
  description: "Updates the target worksheet's saved view. Freeze counts start at the first row and column. Use zero for both counts to unfreeze. Omitted fields keep their current settings.",
  target: "range",
  category: "View",
  params: Type.Object({
    freeze: Type.Optional(Type.Object({
      rows: Type.Integer({ minimum: 0, maximum: workbookRows - 1 }),
      columns: Type.Integer({ minimum: 0, maximum: workbookColumns - 1 })
    }, { additionalProperties: false })),
    showGridlines: Type.Optional(Type.Boolean()),
    showHeadings: Type.Optional(Type.Boolean()),
    zoomPercent: Type.Optional(Type.Integer({ minimum: minimumWorkbookZoomPercent, maximum: maximumWorkbookZoomPercent }))
  }, { additionalProperties: false }),
  run({ setView }, params) { setView(params); }
});

const titleInput = Type.Optional(Type.Union([Type.String({ maxLength: 24 }), Type.Null()]));
const inches = Type.Number({ minimum: 0, maximum: 16 });
const breaks = Type.Optional(Type.Array(Type.String({ minLength: 1, maxLength: 7 }), { maxItems: maximumWorkbookPrintBreaks }));
const section = Type.Optional(Type.Object({
  text: Type.String({ maxLength: maximumWorkbookPrintSectionLength, description: "Text may contain {{page}}, {{pages}}, {{sheet}}, {{file}}, {{date}}, {{time}}." }),
  style: Type.Optional(Type.Object({ ...workbookTextRunSchema.properties.style.properties,
    fontSize: Type.Optional(Type.Integer({ minimum: 1, maximum: 409 })) }, { additionalProperties: false }))
}, { additionalProperties: false }));
const positions = Type.Optional(Type.Object({ left: section, center: section, right: section }, { additionalProperties: false }));
const pageTextVariant = { header: positions, footer: positions };
const pageText = Type.Object({
  ...pageTextVariant,
  first: Type.Optional(Type.Object(pageTextVariant, { additionalProperties: false })),
  even: Type.Optional(Type.Object(pageTextVariant, { additionalProperties: false })),
  alignWithMargins: Type.Optional(Type.Boolean()),
  scaleWithDocument: Type.Optional(Type.Boolean())
}, { additionalProperties: false });
const pageCount = Type.Integer({ minimum: 0, maximum: 32767 });

/** Sets page setup for the worksheet that owns the target. */
export const setWorksheetPrintLayout = defineWorkbookCommand({
  description: "Update the target worksheet's saved print layout, used to export or print later. Put all settings inside params.layout. Areas are ordered A1 rectangles on that sheet, such as [\"A1:G40\", \"A51:G90\"]. An empty list uses the occupied area. Title ranges repeat on each page at the top (titleRows \"1:2\"), bottom (bottomTitleRows \"52:53\"), or left (titleColumns \"A:B\"). Use null for a title to clear it, or layout: null to reset all authored settings. Omitted fields keep their current settings. Margins are in inches. In fit scaling, width or height 0 means that axis is unconstrained. Manual breaks start a new page at a given row number or column letter, such as rowBreaks [\"21\"] or columnBreaks [\"D\"]. An empty list clears the breaks on that axis. Fit scaling ignores manual breaks. Use firstPageNumber or null for automatic numbering. Page text has header and footer sections left, center, and right. Specify first or even to override pages of those types, and null to clear all page text. The whole target worksheet must be writable.",
  target: "range",
  category: "View",
  params: Type.Object({ layout: Type.Union([Type.Null(), Type.Object({
    areas: Type.Optional(Type.Array(Type.String({ minLength: 1, maxLength: 32 }), { maxItems: maximumWorkbookPrintAreas })),
    titleRows: titleInput,
    bottomTitleRows: titleInput,
    titleColumns: titleInput,
    rowBreaks: breaks,
    columnBreaks: breaks,
    firstPageNumber: Type.Optional(Type.Union([Type.Integer({ minimum: 1, maximum: maximumWorkbookFirstPageNumber }), Type.Null()])),
    pageText: Type.Optional(Type.Union([pageText, Type.Null()])),
    paper: Type.Optional(Type.Union((Object.keys(workbookPrintPaperSizes) as WorkbookPrintPaper[]).map(paper => Type.Literal(paper)))),
    landscape: Type.Optional(Type.Boolean()),
    margins: Type.Optional(Type.Object({ left: inches, right: inches, top: inches, bottom: inches, header: Type.Optional(inches), footer: Type.Optional(inches) }, { additionalProperties: false })),
    horizontalCentered: Type.Optional(Type.Boolean({ description: "Center the printed cells and repeated titles between the left and right margins. Pass false to align to the left margin." })),
    verticalCentered: Type.Optional(Type.Boolean({ description: "Center the printed cells and repeated titles between the top and bottom margins. Pass false to align to the top margin." })),
    scaling: Type.Optional(Type.Union([
      Type.Object({ kind: Type.Literal("percent"), percent: Type.Integer({ minimum: 10, maximum: 400 }) }, { additionalProperties: false }),
      Type.Object({ kind: Type.Literal("fit"), width: pageCount, height: pageCount }, { additionalProperties: false })
    ])),
    gridlines: Type.Optional(Type.Boolean()),
    pageOrder: Type.Optional(Type.Union([Type.Literal("downThenOver"), Type.Literal("overThenDown")]))
  }, { additionalProperties: false })]) }, { additionalProperties: false }),
  run({ setPrintLayout }, { layout }) {
    if (layout === null) { setPrintLayout(null); return; }
    const { areas, titleRows, bottomTitleRows, titleColumns, rowBreaks, columnBreaks, firstPageNumber, pageText, ...settings } = layout;
    setPrintLayout({
      ...settings,
      ...(rowBreaks !== undefined && { rowBreaks: rowBreaks.map(ref => parseWorkbookPrintBreak(ref, "row")) }),
      ...(columnBreaks !== undefined && { columnBreaks: columnBreaks.map(ref => parseWorkbookPrintBreak(ref, "column")) }),
      ...(firstPageNumber !== undefined && { firstPageNumber: firstPageNumber ?? undefined }),
      ...(pageText !== undefined && { pageText: pageText ?? undefined }),
      ...(areas !== undefined && { areas: areas.map(parseWorkbookPrintArea) }),
      ...(titleRows !== undefined && { titleRows: titleRows === null ? undefined : parseWorkbookPrintTitles(titleRows, "row") }),
      ...(bottomTitleRows !== undefined && { bottomTitleRows: bottomTitleRows === null ? undefined : parseWorkbookPrintTitles(bottomTitleRows, "row") }),
      ...(titleColumns !== undefined && { titleColumns: titleColumns === null ? undefined : parseWorkbookPrintTitles(titleColumns, "column") })
    });
  }
});

const backgroundParams = Type.Object({
  assetId: Type.Union([Type.String({ pattern: workbookImageIdPattern }), Type.Null()]),
  imageAssets: workbookCellAttachmentsSchema.imageAssets
}, { additionalProperties: false });

/** Sets a native worksheet background using a shared workbook raster. */
export const setWorksheetBackground = defineWorkbookCommand({
  description: "Set a repeating background behind cells on the target worksheet. The operation affects the whole sheet. Reuse a workbook image assetId from an image cell, floating picture, or worksheet view. Pass null to remove the background. Use the local file picker to add a new image or text watermark.",
  target: "range",
  category: "View",
  params: backgroundParams,
  run({ setView, includeImageAssets }, { assetId, imageAssets }) {
    if (imageAssets) includeImageAssets(imageAssets);
    setView({ backgroundAssetId: assetId ?? undefined });
  }
});

/** Applies one shared background to every worksheet in a single authorized edit. */
export const setWorkbookBackground = defineWorkbookWholeCommand({
  description: "Set the repeating background behind cells on every worksheet, including hidden sheets. Reuse a workbook image assetId. Pass null to remove all worksheet backgrounds.",
  target: "workbook",
  category: "View",
  params: backgroundParams,
  run({ setWorkbookBackground, includeImageAssets }, { assetId, imageAssets }) {
    if (imageAssets) includeImageAssets(imageAssets);
    setWorkbookBackground(assetId ?? undefined);
  }
});

const viewId = Type.String({ pattern: workbookNamedViewIdPattern });
const viewName = Type.String({ minLength: 1, maxLength: maximumWorkbookNamedViewNameLength });
const viewFilter = Type.Object({
  tableId: Type.Optional(Type.String({ minLength: 1, maxLength: 128, description: "Native table ID from structuredTables. Omit for the ordinary worksheet filter." })),
  range: Type.String({ minLength: 1, maxLength: 32, description: "Entire A1 filter range on the target worksheet, including its header." }),
  columns: workbookFilterColumnsSchema,
  sort: Type.Optional(workbookRowSortCriteriaSchema)
}, { additionalProperties: false });

/** Saves reusable filter and sort definitions without activating them in any worksheet session. */
export const setWorksheetNamedView = defineWorkbookCommand({
  description: "Save, rename or delete a named worksheet view. Set target to {sheetId, range: \"A1\"} using the worksheet ID from the directory. List the actual filter ranges under params.filters. Use action save with a name and one entry per filter to override. Each entry requires the exact current autoFilter or structured table filterRange including its header. Include tableId for table filters. An empty columns list displays every row allowed by other filters for that owner. Supply sort with the ordered comparison keys using worksheet column letters, such as {keys:[{column:\"B\",direction:\"asc\"},{column:\"D\",direction:\"desc\"}]}. This records a personal row order for viewers who select the saved view. Omit id to create, or supply an existing id to replace the saved criteria. Use action rename with id and name, or action delete with id. All actions require full worksheet write permission.",
  target: "range",
  category: "View",
  params: Type.Union([
    Type.Object({ action: Type.Literal("save"), id: Type.Optional(viewId), name: viewName, filters: Type.Array(viewFilter, { maxItems: maximumWorkbookNamedViewFilters }) },
      { additionalProperties: false }),
    Type.Object({ action: Type.Literal("rename"), id: viewId, name: viewName }, { additionalProperties: false }),
    Type.Object({ action: Type.Literal("delete"), id: viewId }, { additionalProperties: false })
  ], { examples: [{ action: "save", name: "Open orders", filters: [{ range: "A1:D25", columns: [
    { column: "D", rule: { kind: "values", values: ["Open"], blanks: false } }
  ], sort: { keys: [{ column: "B", direction: "asc" }] } }] }] }),
  /** @param context - The staged worksheet and its command ports. @param params - Saved definition or metadata action. */
  run({ target, editNamedView }, params) {
    if (params.action !== "save") { editNamedView(params); return; }
    editNamedView({ ...params, filters: params.filters.map(({ range, tableId, columns, sort }) => ({
      range: parseWorkbookRange(target.sheetId, range), tableId, sort,
      columns: columns.map(({ column, rule }) => ({ column: parseWorkbookColumn(column), rule }))
    })) });
  }
});
