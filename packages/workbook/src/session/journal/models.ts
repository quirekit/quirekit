import { readWorkbookMergeRecipes } from "../../data/assembly/merge/model";
import { createWorkbookCommentStore } from "../../comments/store";
import { createWorkbookPivotStore } from "../../data/pivot/store";
import { createWorkbookStructuredTableStore } from "../../data/structured-table/store";
import { createWorkbookValidationStore } from "../../data/validation/store";
import { copyWorkbookDefinedNames } from "../../formula/names/model";
import { copyWorkbookExternalLinks } from "../../formula/external-links/cache";
import { copyWorkbookCalculationSettings } from "../../formula/settings/model";
import { createWorkbookStore } from "../../model/store";
import { WorkbookError } from "../../model/error";
import type { WorkbookAddress, WorkbookRange, WorkbookSnapshot } from "../../model/types";
import { createWorkbookPlacedDrawingStores } from "../../presentation/drawing/store";
import { assertWorkbookDrawingGroups } from "../../presentation/drawing/group/stack";
import { createWorkbookChartStore } from "../../presentation/chart/store";
import { createWorkbookCheckboxStore } from "../../presentation/checkbox/store";
import { createWorkbookConditionalStore } from "../../presentation/conditional/store";
import { createWorkbookHyperlinkStore } from "../../presentation/hyperlink/store";
import type { WorkbookHyperlink } from "../../presentation/hyperlink/types";
import { createWorkbookImageStore } from "../../presentation/image/store";
import { createWorkbookMergeStore } from "../../presentation/merge/store";
import { createWorkbookFormatStore } from "../../presentation/store";
import { retainedWorkbookStructuredTables } from "../../presentation/table/styles/managed";
import type { WorkbookAppearance } from "../../presentation/types";
import { validateWorksheetId } from "../../structure/worksheets";
import { openWorkbookFormulaState } from "../calculation/manual";
import { createWorkbookStructure } from "../structure/positions";

/** @param initial - Authored state at a single workbook revision. @param appearance - Original workbook file layout.
 * @returns Validated stores that can be installed together at a single publication boundary. */
export function createWorkbookRevisionModels(initial: WorkbookSnapshot, appearance: WorkbookAppearance | undefined) {
  const store = createWorkbookStore(initial, appearance);
  const definedNames = copyWorkbookDefinedNames(initial.definedNames ?? [], store.worksheetList());
  const externalLinks = copyWorkbookExternalLinks(initial.externalLinks);
  const tables = createWorkbookStructuredTableStore(initial.structuredTables ?? retainedWorkbookStructuredTables(appearance), store.worksheetList());
  const structure = createWorkbookStructure(initial, appearance, store.worksheetList(), tables.list());
  const charts = createWorkbookChartStore(initial);
  const drawings = createWorkbookPlacedDrawingStores(initial);
  const { pictures, shapes } = drawings;
  if (pictures.list().some(({ id }) => charts.has(id) || shapes.has(id)) || shapes.list().some(({ id }) => charts.has(id) || pictures.has(id))) {
    throw new WorkbookError("invalid-input", "Worksheet drawings must have distinct identities.");
  }
  assertWorkbookDrawingGroups(charts.list(), pictures.list(), shapes.list());
  const pivots = createWorkbookPivotStore(initial.pivotTables ?? [], store.worksheetList());
  const comments = createWorkbookCommentStore(initial.commentThreads ?? [], store.worksheetList());
  const merges = createWorkbookMergeStore(initial, structure.appearance());
  const validations = createWorkbookValidationStore(initial);
  const checkboxes = createWorkbookCheckboxStore(initial);
  const conditional = createWorkbookConditionalStore(initial);
  const images = createWorkbookImageStore(initial);
  const hyperlinks = createWorkbookHyperlinkStore(initial);
  const formats = createWorkbookFormatStore(initial, structure.appearance);
  const worksheetIds = new Set((initial.retiredSheetIds ?? []).map(id => { validateWorksheetId(id); return id; }));
  for (const sheet of initial.sheets) worksheetIds.add(sheet.id);
  const calculationSettings = copyWorkbookCalculationSettings(initial.calculationSettings);
  const tableMergeRecipes = readWorkbookMergeRecipes(initial.tableMergeRecipes ?? [], store.worksheetList());
  return { store, definedNames, externalLinks, calculationSettings, tableMergeRecipes, ...openWorkbookFormulaState(initial, calculationSettings.mode === "manual"),
    structure, charts, drawings, pictures, shapes, pivots, tables, comments, merges, validations, checkboxes,
    conditional, images, hyperlinks, formats, worksheetIds };
}

/** @param current - Reads the installed revision, including after an administrative restoration.
 * @returns Stable reader functions for sessions and long-lived command sources. */
export function createWorkbookModelReader(current: () => ReturnType<typeof createWorkbookRevisionModels>) {
  return {
    /** @returns Charts in paint order. */
    charts: () => current().charts.list(),
    /** @returns Floating pictures in their drawing order. */
    pictures: () => current().pictures.list(),
    /** @returns Shapes and text boxes in paint order. */
    shapes: () => current().shapes.list(),
    /** @param id - Candidate drawing ID. @returns Whether a drawing already owns it. */
    hasDrawingId(id: string): boolean {
      const { charts, pictures, shapes } = current();
      return charts.has(id) || pictures.has(id) || shapes.has(id);
    },
    /** @param sheetId - Requested worksheet. @param target - Optional intersecting range. @returns Its merged ranges. */
    mergedRanges: (sheetId: string, target?: WorkbookRange) => current().merges.list(sheetId, target),
    /** @param sheetId - Requested worksheet. @returns Its merge index. */
    mergeIndex: (sheetId: string) => current().merges.index(sheetId),
    /** @returns Merge recipes in the current checkpoint. */
    tableMergeRecipes: () => current().tableMergeRecipes,
    /** @returns Installed pivot tables. */
    pivotTables: () => current().pivots.list(),
    /** @returns Installed native table definitions, when transaction-managed. */
    structuredTables: () => current().tables.list(),
    /** @returns Installed comment threads. */
    commentThreads: () => current().comments.list(),
    /** @param range - Worksheet query rectangle. @returns Discussions intersecting it. */
    commentThreadsIn: (range: WorkbookRange) => current().comments.inRange(range),
    /** @param cell - Requested cell. @returns Its comment thread, if present. */
    cellCommentAt: (cell: WorkbookAddress) => current().comments.at(cell),
    /** @param matches - Link predicate. @returns Matching anchors from the published revision. */
    hyperlinkAddresses: (matches: (link: WorkbookHyperlink) => boolean) => current().hyperlinks.addresses(matches),
    /** @returns Installed defined names. */
    definedNames: () => current().definedNames,
    /** @returns Confirmed offline external workbook caches. */
    externalLinks: () => current().externalLinks,
    /** @returns Installed workbook calculation options. */
    calculationSettings: () => current().calculationSettings,
    /** @param cell - Requested cell. @returns Its effective validation rule. */
    validationAt: (cell: WorkbookAddress) => current().validations.at(cell),
    /** @param sheetId - Requested worksheet. @param target - Optional intersecting range. @returns Its validation rules. */
    dataValidations: (sheetId: string, target?: WorkbookRange) => current().validations.list(sheetId, target),
    /** @param sheetId - Requested worksheet. @param target - Optional intersecting range. @returns Its checkbox ranges. */
    checkboxRanges: (sheetId: string, target?: WorkbookRange) => current().checkboxes.list(sheetId, target),
    /** @param id - Workbook media ID. @returns Its media, if known. */
    imageAsset: (id: string) => current().images.get(id),
    /** @param cell - Requested cell. @returns Its hyperlink, if present. */
    hyperlink: (cell: WorkbookAddress) => current().hyperlinks.get(cell),
    /** @param sheetId - Requested worksheet. @param target - Optional intersecting range. @returns Its conditional formatting rules. */
    conditionalFormats: (sheetId: string, target?: WorkbookRange) => current().conditional.list(sheetId, target),
    /** @returns Current positions of the retained source layout. */
    appearance: () => current().structure.appearance(),
    /** @param id - Candidate worksheet ID. @returns Whether the worksheet ID has been used. */
    hasWorksheetId: (id: string) => current().worksheetIds.has(id)
  };
}
