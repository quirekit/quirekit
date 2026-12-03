import { summarizeWorkbookPivot } from "../../data/pivot/model";
import { readWorkbookValidationOptions } from "../../data/validation/options";
import { createWorkbookValidationReader } from "../../data/validation/evaluation/resolve";
import { defaultWorkbookCalculationSettings } from "../../formula/settings/model";
import { WorkbookError } from "../../model/error";
import { validateWorkbookAddress, validateWorkbookRange } from "../../model/range";
import { workbookSourceTableAt } from "../../presentation/table/styles/source";
import type { WorkbookMetadataQueries, WorkbookReadContext } from "./types";

/**
 * Reads workbook topology, attachments and rules from the current revision.
 * @param context - Session read authority.
 * @returns Workbook directory and metadata queries.
 */
export function createWorkbookMetadataQueries(context: WorkbookReadContext): WorkbookMetadataQueries {
  const { workbook, assertOpen, cell, tableLayouts } = context;

  return {
    /** @returns Whether the published workbook needs calculation. */
    calculationPending() { assertOpen(); return workbook.formulaPendingRevision() !== undefined; },
    /** @returns Active dynamic arrays. */
    formulaSpills() { assertOpen(); return workbook.formulaSpills(); },
    /** @param sheetId - Worksheet identity. @returns Its row and column groups. */
    worksheetOutline(sheetId) {
      assertOpen();
      workbook.store.sheetName(sheetId);
      return workbook.store.worksheetDimensions(sheetId).outline;
    },
    /** @returns Current worksheets with their presentation, names and report metadata. */
    directory() {
      assertOpen();
      const { store, revision } = workbook;
      const charts = workbook.charts(), pictures = workbook.pictures(), shapes = workbook.shapes();
      const definedNames = workbook.definedNames();
      const pivots = workbook.pivotTables();
      const managed = new Map(workbook.structuredTables().map(table => [table.id, table]));
      const structuredTables = [...workbook.appearance()?.sheets.values() ?? []].flatMap(sheet =>
        (sheet.tables ?? []).flatMap(({ id, name, range, header, totals, columns, filter }) => {
          if (!columns?.length) return [];
          const table = id && managed.get(id);
          const sorts = table ? table.sorts : undefined;
          return [{ ...(table && { id: table.id }), name, range: { ...range }, header, totals, columns: [...columns],
            ...(filter && { filter }), ...(sorts && { sorts }) }];
        }));
      const calculationSettings = workbook.calculationSettings();
      const results = new Map(workbook.tableMergeRecipes().map(({ output }) => [output.sheetId, output]));
      const sheets = store.directory().map(sheet => {
        const mergeResult = results.get(sheet.id);
        return mergeResult ? { ...sheet, mergeResult } : sheet;
      });
      return { id: store.id, name: store.name, revision, sheets, ...(charts.length && { charts }), ...(pictures.length && { pictures }), ...(shapes.length && { shapes }),
        ...(definedNames.length && { definedNames }), ...(pivots.length && { pivotTables: pivots.map(summarizeWorkbookPivot) }),
        ...(structuredTables.length && { structuredTables }),
        ...(workbook.formulaPendingRevision() !== undefined && { calculationPending: true }),
        ...(calculationSettings !== defaultWorkbookCalculationSettings && { calculationSettings }) };
    },
    /** @returns The ordered set of worksheets. */
    worksheets() { assertOpen(); return workbook.store.worksheetList(); },
    /** @returns Committed charts in workbook order. */
    charts() { assertOpen(); return workbook.charts(); },
    /** @returns Committed floating pictures. */
    pictures() { assertOpen(); return workbook.pictures(); },
    /** @returns Committed floating shapes. */
    shapes() { assertOpen(); return workbook.shapes(); },
    /** @returns Current pivot definitions. */
    pivotTables() { assertOpen(); return workbook.pivotTables(); },
    /** @param sheetId - Worksheet identity. @returns Native table layouts. */
    structuredTableLayouts(sheetId) {
      assertOpen();
      return tableLayouts(sheetId);
    },
    /** @param address - Physical cell. @returns Its enclosing source table if present. */
    structuredTableAt(address) {
      assertOpen();
      return workbookSourceTableAt(workbook.appearance()?.sheets.get(address.sheetId), address);
    },
    /** @returns Published workbook and worksheet names. */
    definedNames() { assertOpen(); return workbook.definedNames(); },
    /** @returns Registered external workbook links. */
    externalLinks() { assertOpen(); return workbook.externalLinks(); },
    /** @param id - Raster asset identity. @returns Its published asset when available. */
    imageAsset(id) { assertOpen(); return workbook.imageAsset(id); },
    /** @param address - Physical cell. @returns Its hyperlink if present. */
    readHyperlink(address) {
      assertOpen();
      validateWorkbookAddress(address);
      return workbook.hyperlink(address);
    },
    /** @param sheetId - Worksheet identity. @param target - Optional intersecting range. @returns Matching merges. */
    mergedRanges(sheetId, target) {
      assertOpen();
      workbook.store.sheetName(sheetId);
      if (target) {
        if (target.sheetId !== sheetId) throw new WorkbookError("invalid-input", "Choose a merge query range in the requested worksheet.");
        validateWorkbookRange(target);
      }
      return workbook.mergedRanges(sheetId, target);
    },
    /** @param sheetId - Worksheet identity. @param target - Optional intersecting range. @returns Matching rules. */
    dataValidations(sheetId, target) {
      assertOpen();
      workbook.store.sheetName(sheetId);
      if (target) {
        validateWorkbookRange(target);
        if (target.sheetId !== sheetId) throw new WorkbookError("invalid-input", "Choose a validation query range in the requested worksheet.");
      }
      return workbook.dataValidations(sheetId, target);
    },
    /** @param sheetId - Worksheet identity. @param target - Optional intersecting range. @returns Matching rules. */
    conditionalFormats(sheetId, target) {
      assertOpen();
      workbook.store.sheetName(sheetId);
      if (target) {
        validateWorkbookRange(target);
        if (target.sheetId !== sheetId) throw new WorkbookError("invalid-input", "Choose a conditional format range in the requested worksheet.");
      }
      return workbook.conditionalFormats(sheetId, target);
    },
    /** @param sheetId - Worksheet identity. @param target - Optional intersecting range. @returns Matching checkbox scopes. */
    checkboxRanges(sheetId, target) {
      assertOpen();
      workbook.store.sheetName(sheetId);
      if (target) {
        validateWorkbookRange(target);
        if (target.sheetId !== sheetId) throw new WorkbookError("invalid-input", "Choose a checkbox query range in the requested worksheet.");
      }
      return workbook.checkboxRanges(sheetId, target);
    },
    /** @param address - Physical cell. @returns Its active rule and resolved choices. */
    validationAt(address) {
      assertOpen();
      validateWorkbookAddress(address);
      workbook.store.sheetName(address.sheetId);
      const rule = workbook.validationAt(address);
      if (!rule) return null;
      const reader = createWorkbookValidationReader(({ sheetId, row, column }) => cell(sheetId, row, column).result,
        point => workbook.formulaSpillAt(point)?.range, workbook.store.worksheetList(), workbook.definedNames());
      const options = readWorkbookValidationOptions(rule, address, reader);
      return { rule, ...(options && { options }) };
    },
    /** @param sheetId - Worksheet identity. @returns Its saved view settings. */
    worksheetView(sheetId) {
      assertOpen();
      workbook.store.sheetName(sheetId);
      return workbook.store.worksheetView(sheetId);
    },
    /** @param sheetId - Worksheet identity. @returns The current worksheet name. */
    sheetName(sheetId) { assertOpen(); return workbook.store.sheetName(sheetId); },
  };
}
