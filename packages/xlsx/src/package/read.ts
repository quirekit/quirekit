import { validateWorkbookRowCalculation, copyWorkbookCalculationSettings, workbookDefinedNameLookup, workbookTransactionCellLimit,
  type WorkbookSnapshot, type WorkbookStoredFormulaResult } from "@quirekit/workbook";
import { v4 as uuidv4 } from "uuid";
import { readXlsxCommentPackage } from "../comments/package/read";
import { readXlsxExternalLinks } from "../external-links/read";
import { createXlsxCellImageImport } from "../image/read";
import { readXlsxArrayMetadataPart } from "../metadata/package";
import { assertXlsxInputSize, openArchive } from "../opc/archive";
import { readRelationships, relationshipOfType, relationshipsPath } from "../opc/relationships";
import { child, children, parsePart, rootOf, spreadNs } from "../opc/xml";
import { readXlsxPivotPackage } from "../pivot/package/read";
import { isXlsxSlicerName, readXlsxSlicerCacheParts } from "../pivot/slicer/names";
import { canWriteXlsxSourceTables, supportsXlsxStructuredFormulas, xlsxStructuredTableDefinitions } from "../table/ownership";
import type { XlsxOpenOptions, XlsxWorkbookFile } from "../types";
import { readXlsxWpsListOptions } from "../worksheet/validation/list-options/wps";
import { hasRetainedXlsxCalculation, readXlsxCalculationSettings, xlsxCalculationIsPending } from "./calculation-metadata";
import { readXlsxDashboards } from "./dashboard";
import { readXlsxReconciliationRules } from "./assembly/reconciliation";
import { readXlsxMergeRecipes } from "./assembly/merge";
import { createXlsxConditionalNameResolver } from "./names/conditional";
import { readWorkbookDefinedNames } from "./names/defined";
import { isWorksheetFilterName, validateFilterDatabaseNames } from "./names/filter";
import { isPrintName } from "./names/print";
import { readXlsxAppearance } from "./open/appearance";
import { readXlsxWorksheetDirectory, readXlsxWorksheetPrintNames } from "./open/directory";
import { noteXlsxWorkbookRestrictions } from "./open/restrictions";
import { projectXlsxSnapshot } from "./open/snapshot";
import { createXlsxSourceWriter } from "./open/source-write";
import { readXlsxWorksheetParts } from "./open/worksheets";

/**
 * @param name - Workbook display name supplied by the host.
 * @param input - Local XLSX bytes.
 * @param options - Cell input ownership and optional saved result observation.
 * @returns Editable workbook or a read-only projection and its retained original.
 */
export function openXlsx(name: string, input: Uint8Array, options: XlsxOpenOptions = {}): XlsxWorkbookFile {
  assertXlsxInputSize(input.byteLength);
  // Own the archived bytes even when callers pass a Node Buffer, whose slice shares storage.
  const rowCalculation = options.rowCalculation === true && options.shareCellInputs === true;
  const original = new Uint8Array(input);
  const parts = openArchive(original);
  const rootRels = relationshipsPath("");
  const rootRelationships = readRelationships(parsePart(parts[rootRels], rootRels), "");
  const workbookPath = relationshipOfType(rootRelationships, "officeDocument")?.path;
  if (!workbookPath) throw new Error("该文件没有可读取的 XLSX 工作簿。");
  const workbookXml = parsePart(parts[workbookPath], workbookPath);
  const workbook = rootOf(workbookXml, spreadNs, "workbook");
  const relPath = relationshipsPath(workbookPath);
  const relationships = readRelationships(parsePart(parts[relPath], relPath), workbookPath);
  const wpsLists = readXlsxWpsListOptions(parts, relationships);

  const restrictions = new Set<string>();
  const external = readXlsxExternalLinks(parts, workbook, relationships, restrictions);
  const importedCalculationSettings = readXlsxCalculationSettings(workbook, restrictions);
  const manualCalculation = importedCalculationSettings?.mode === "manual";
  const cachedCalculation = hasRetainedXlsxCalculation(workbook);
  const arrays = readXlsxArrayMetadataPart(parts, relationships, workbookPath);
  const retainedCalculation: WorkbookStoredFormulaResult[] | undefined = manualCalculation || cachedCalculation || arrays ? [] : undefined;
  let retainedCells = 0;
  /** @param entry - One native formula cache. @param authored - Whether the editable snapshot owns this formula. */
  function retainResult(entry: WorkbookStoredFormulaResult, authored: boolean): void {
    options.onSavedFormulaResult?.(entry);
    if (!authored || !retainedCalculation) return;
    retainedCells += 1 + (entry.spill?.values.length ?? 0);
    if (retainedCells <= workbookTransactionCellLimit) retainedCalculation.push(entry);
  }
  const images = createXlsxCellImageImport(parts, relationships, restrictions, workbookPath);
  const imageRoles = new Set(images?.graph?.roles.map(({ id }) => id));
  const worksheetRestrictions = new Set<string>();
  noteXlsxWorkbookRestrictions(parts, workbook, relationships, imageRoles, external?.ids,
    arrays?.owned ? arrays.relation.id : undefined, restrictions, worksheetRestrictions);
  const names = children(child(workbook, "definedNames") ?? workbook, "definedName");
  let slicers: ReturnType<typeof readXlsxSlicerCacheParts> | undefined;
  try { slicers = readXlsxSlicerCacheParts(parts, workbook, relationships); }
  catch { restrictions.add("未支持的切片器缓存关系或名称"); }
  const printNames = names.filter(isPrintName);
  const filterNames = names.filter(isWorksheetFilterName);
  const date1904 = child(workbook, "workbookPr")?.getAttribute("date1904");
  const dateSystem = date1904 === "1" || date1904 === "true" ? "1904" : "1900";

  const presentation = readXlsxAppearance(parts, relationships, restrictions);
  const { styles, tableStyles, checkboxStyles } = presentation;
  const { entries, sheetPaths, initialWorksheetId } = readXlsxWorksheetDirectory(workbook, relationships, restrictions);
  const comments = readXlsxCommentPackage(parts, workbookPath, relationships, sheetPaths, restrictions);
  const definedNames = readWorkbookDefinedNames(names.filter(node =>
    !(slicers?.claimed.has(node.getAttribute("name")?.toUpperCase() ?? "") && isXlsxSlicerName(node))), entries, restrictions);
  const resolveHyperlinkName = workbookDefinedNameLookup(definedNames, entries);
  const conditionalNames = createXlsxConditionalNameResolver(names, entries, definedNames);
  const print = readXlsxWorksheetPrintNames(printNames, entries, relationships, worksheetRestrictions);
  // Resolve worksheet ownership before parsing the PivotTable caches and source formats that depend on it.
  const { sheets, importedResults, numericIndexes, namedViewPaths, sourceTables, sheetAppearance, cellImages, drawings, backgrounds, hyperlinkRelations, sheetSlicerLinks,
    axisRestrictions, cellShiftRestrictions, sortRestrictions, freezeRestrictions, printLayoutRestrictions } =
    readXlsxWorksheetParts({ parts, rowCalculation, protectChartSheets: options.protectChartSheets === true && !rowCalculation,
      shared: options.shareCellInputs === true, archiveBytes: original.byteLength, entries, presentation, print, dateSystem, wpsLists, conditionalNames,
      resolveHyperlinkName, comments, images, retainResult: retainedCalculation || options.onSavedFormulaResult ? retainResult : undefined, arrays, external },
    restrictions, worksheetRestrictions);
  const { protectedGraph, charts: editableCharts, drawingGraphs, previews, pictures, shapes, groups, editablePictures, editableShapes, pictureAssets } = drawings.finish(restrictions, workbookPath);
  if (protectedGraph) {
    worksheetRestrictions.add("需原样保留的图表工作表");
    if (!entries.some(entry => !entry.visibility && !protectedGraph.locked.has(entry.id))) restrictions.add("所有可见工作表均含受保护图表");
  }
  const pivots = readXlsxPivotPackage(parts, workbook, workbookPath, relationships, entries, sheetPaths, dateSystem,
    { ...styles, sheets: sheetAppearance }, restrictions, drawingGraphs, sheetSlicerLinks, slicers?.parts ?? []);
  if (!validateFilterDatabaseNames(filterNames, sheets)) restrictions.add("筛选名称与工作表范围不一致");
  const imageAssets = [...(images?.assets() ?? []), ...pictureAssets, ...backgrounds.assets()];
  const fitsCache = retainedCells <= workbookTransactionCellLimit;
  if (!fitsCache && manualCalculation) restrictions.add("手动计算缓存超出当前工作簿容量，预览使用自动计算");
  if (!fitsCache && arrays) restrictions.add("动态数组缓存超出当前工作簿容量");
  const calculationSettings = !fitsCache && manualCalculation
    ? copyWorkbookCalculationSettings({ ...importedCalculationSettings, mode: undefined }) : importedCalculationSettings;
  const formulaResults = fitsCache && (manualCalculation || retainedCalculation?.length) ? retainedCalculation : undefined;
  const calculationPending = manualCalculation && formulaResults?.length
    && (xlsxCalculationIsPending(workbook) || formulaResults.some(entry => entry.result.status === "unavailable"));
  // A pending manual calculation may have saved results from an earlier set of literals.
  if (!manualCalculation || fitsCache && !calculationPending) importedResults.finish();
  const tableMergeRecipes = readXlsxMergeRecipes(workbook, entries);
  const dashboards = readXlsxDashboards(workbook, entries);
  const reconciliationRules = readXlsxReconciliationRules(workbook, entries);
  if (!dashboards) restrictions.add("仪表盘的配置无法读取");
  const content: WorkbookSnapshot = {
    version: 1, revision: 0, id: uuidv4(), name,
    dateSystem,
    ...(external && { externalLinks: external.links }),
    ...(calculationSettings && { calculationSettings }),
    ...(formulaResults && { formulaResults }),
    ...(calculationPending && { formulaPendingRevision: 0 }),
    sheets: sheets.map(sheet => {
      const dashboard = dashboards?.get(sheet.id), reconciliationRule = reconciliationRules.get(sheet.id);
      return dashboard || reconciliationRule ? { ...sheet, ...(dashboard && { dashboard }), ...(reconciliationRule && { reconciliationRule }) } : sheet;
    }), ...(definedNames.length && { definedNames }), ...(editableCharts.length && { charts: editableCharts }),
    ...(editablePictures.length && { pictures: editablePictures }), ...(editableShapes.length && { shapes: editableShapes }),
    ...(tableMergeRecipes.length && { tableMergeRecipes }),
    ...(pivots.tables.length && { pivotTables: pivots.tables }), ...(imageAssets.length && { imageAssets }),
    ...(comments.threads.length && { commentThreads: comments.threads })
  };
  const appearance = { ...styles, sheets: sheetAppearance, newTableStyle: tableStyles.authored };
  if (!canWriteXlsxSourceTables(parts, sourceTables, content)) restrictions.add("结构化表");
  if (sourceTables.length && !supportsXlsxStructuredFormulas(content, appearance)) restrictions.add("结构化引用包含暂未支持的组合");
  if (restrictions.size) for (const [id, sheet] of sheetAppearance) {
    if (sheet.tables?.length) sheetAppearance.set(id, { ...sheet, tables: sheet.tables.map(table => ({ ...table, id: undefined })) });
  }
  const baseline = !restrictions.size && sourceTables.length
    ? { ...content, structuredTables: xlsxStructuredTableDefinitions(sourceTables) } : content;
  if (rowCalculation) {
    if (arrays || manualCalculation || restrictions.size || sourceTables.length) throw new Error("该工作簿不支持按行分批计算。");
    validateWorkbookRowCalculation(baseline);
  }
  const worksheetRestriction = worksheetRestrictions.size
    ? `原文件含${[...worksheetRestrictions].join("、")}，当前无法安全操作工作表目录。` : undefined;
  // Keep the originating spill footprint for write-back. Auto files with a requested recalculation open on newly calculated values.
  const snapshot = arrays && !manualCalculation && !cachedCalculation && !restrictions.size
    ? { ...baseline, formulaResults: undefined } : baseline;
  return {
    snapshot: projectXlsxSnapshot(snapshot, options.shareCellInputs), restrictions: [...restrictions], axisRestrictions: new Map(axisRestrictions), sortRestrictions: new Map(sortRestrictions),
    cellShiftRestrictions: new Map(cellShiftRestrictions),
    ...(protectedGraph && !restrictions.size && { protectedChartSheets: [...protectedGraph.locked] }),
    appearance, charts: previews, pictures, shapes, ...(groups.length && { groups }), cellImages, initialWorksheetId, freezeRestrictions: new Map(freezeRestrictions),
    printLayoutRestrictions: new Map(printLayoutRestrictions),
    ...(worksheetRestriction && { worksheetRestriction }),
    original: () => original.slice(),
    write: createXlsxSourceWriter({ protectedParts: protectedGraph?.paths, rowCalculation, numericIndexes, workbookPath, workbookXml, relationships, sheetPaths, backgroundPaths: backgrounds.paths, baseline,
      externalLinkParts: external?.native, appearance, drawingGraphs, checkboxStyles,
      hyperlinkRelations, imageGraph: images?.graph, arrayMetadata: arrays?.owned ? arrays.relation : undefined,
      pivotGraph: pivots.graph, commentGraph: comments.graph, namedViewPaths, sourceTables, printLayoutRestrictions },
    { original, sheets, restrictions, worksheetRestriction, axisRestrictions, cellShiftRestrictions, sortRestrictions, freezeRestrictions })
  };
}
