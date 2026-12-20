import type { NumericIndex } from "../../worksheet/data/types";
import { defaultWorkbookWorksheetView, type WorkbookSheet, type WorkbookSheetAppearance, type WorkbookSheetCellImages,
  type WorkbookWorksheetPrintLayout } from "@quirekit/workbook";
import { createXlsxDrawingImport } from "../../drawing/import";
import { drawingPartRelationships } from "../../drawing/read";
import { worksheetShapeTheme } from "../../drawing/shapes/paint";
import { verifyXlsxPartOwnership } from "../../opc/ownership";
import type { PackageRelationship } from "../../opc/types";
import { child } from "../../opc/xml";
import { pivotRoles } from "../../pivot/xml";
import { readXlsxSlicerLinks } from "../../pivot/slicer/xml";
import type { XlsxSlicerLink } from "../../pivot/slicer/types";
import { readXlsxTables } from "../../table/read";
import type { XlsxSourceTable } from "../../table/types";
import { worksheetPositionRestrictions } from "../../worksheet/axis";
import { createXlsxWorksheetBackgroundImport } from "../../worksheet/background/read";
import { readXlsxCheckboxRanges } from "../../worksheet/checkbox/ranges";
import { readXlsxConditionalFormats } from "../../worksheet/conditional/read";
import { XlsxReadBudget } from "../../worksheet/data/budget";
import { openXlsxWorksheetSource } from "../../worksheet/data/source";
import { hasUnknownWorksheetExtensions } from "../../worksheet/filters/visibility";
import { createXlsxFormulaResultReader } from "../../worksheet/formula/imported";
import { readXlsxHyperlinks } from "../../worksheet/hyperlinks/read";
import { readXlsxPageSetup } from "../../worksheet/print/setup";
import { readXlsxProgressFormats } from "../../worksheet/progress/read";
import { readWorksheet } from "../../worksheet/read";
import { xlsxSortRestriction } from "../../worksheet/sort/relocate";
import { readXlsxValidations } from "../../worksheet/validation/read";
import { readXlsxNamedViews } from "../../worksheet/view/named/read";
import { xlsxNamedViewContentType } from "../../worksheet/view/named/xml";
import { readXlsxWorksheetView, xlsxFreezeRestriction } from "../../worksheet/view/read";
import { readXlsxTabColor } from "../../worksheet/view/tab-color";
import { readXlsxPrintRanges } from "../names/print-layout";
import type { XlsxWorksheetReadResources } from "./types";

/** @param resources - Worksheet directory and shared readers created from native package parts.
 * @param restrictions - Read-only diagnostics accumulated during the import.
 * @param worksheetRestrictions - Reasons why directory edits cannot safely follow the source graph.
 * @returns Worksheet inputs and per-sheet presentation, relationships, and write constraints. */
export function readXlsxWorksheetParts(resources: XlsxWorksheetReadResources, restrictions: Set<string>, worksheetRestrictions: Set<string>) {
  const { parts, entries, presentation, print: { printBySheet, unknownPrintOwner }, dateSystem, wpsLists,
    conditionalNames, resolveHyperlinkName, comments, images, retainResult, arrays, external } = resources;
  const { themeRoot, theme, runColor, strings, styles, checkboxStyles, differentials, differentialPreviews, tableStyles } = presentation;
  const cellImages = new Map<string, WorkbookSheetCellImages>();
  const sheetAppearance = new Map<string, WorkbookSheetAppearance>();
  const hyperlinkRelations = new Map<string, ReadonlySet<string>>();
  const axisRestrictions = new Map<string, string>();
  const cellShiftRestrictions = new Map<string, string>();
  const sortRestrictions = new Map<string, string>();
  const freezeRestrictions = new Map<string, string>();
  const printLayoutRestrictions = new Map<string, string>();
  const sheets: WorkbookSheet[] = [];
  const sourceTables: XlsxSourceTable[] = [];
  const namedViewPaths = new Map<string, string>();
  const namedViewOwners = new Map<string, ReadonlySet<string>>();
  const sheetSlicerLinks = new Map<string, readonly XlsxSlicerLink[]>();

  const sheetNames = new Map(entries.map(({ name, id }) => [name.toLowerCase(), id]));
  const drawings = createXlsxDrawingImport(parts, theme, sheetNames, worksheetShapeTheme(themeRoot, theme));
  const backgrounds = createXlsxWorksheetBackgroundImport(parts);
  const numericIndexes = new Map<string, NumericIndex>();
  const budget = new XlsxReadBudget(resources.archiveBytes, parts, resources.rowCalculation);
  const importedResults = createXlsxFormulaResultReader(entries);
  for (const [index, owner] of entries.entries()) {
    const { id, name, path, visibility } = owner;
    const worksheetSource = openXlsxWorksheetSource(parts[path], path, Boolean(arrays?.indexes), budget, resources.shared);
    if (worksheetSource.numericIndex) numericIndexes.set(id, worksheetSource.numericIndex);
    const worksheet = worksheetSource.root;
    const tablePresentation = readXlsxTables(worksheet, path, id, parts, tableStyles, { dateSystem, differentials, resolveColor: runColor });
    if (child(worksheet, "tableParts") && !tablePresentation?.supported) restrictions.add("结构化表");
    if (child(worksheet, "customSheetViews")) worksheetRestrictions.add("自定义工作表视图");
    const progress = child(worksheet, "dataValidations") ? readXlsxProgressFormats(worksheet, id, differentials, runColor) : undefined;
    const { writable: managedValidations, rules: validations, progressConditions } = readXlsxValidations(worksheet, id, entries, progress, wpsLists);
    if (!managedValidations) restrictions.add("数据有效性包含暂未支持的规则");
    const { formats: conditionalFormats, previews: conditionalPreviews } = readXlsxConditionalFormats(worksheet, id, {
      styles: differentials, previewStyles: differentialPreviews, color: runColor,
      resolveNames: (source, anchor) => conditionalNames(source, owner, anchor)
    }, progressConditions);
    const { cells, candidates, cellImages: sheetImages, appearance, dimensions, autoFilter, sorts, merges, managedMerges, restoredTables } =
      readWorksheet(worksheetSource, id, strings, runColor, dateSystem, restrictions, styles, images?.resolve, tablePresentation?.tables, differentials,
        retainResult, arrays?.indexes, conditionalFormats, external?.supports,
        (formula, anchor) => conditionalNames(formula, owner, anchor) === formula);
    importedResults.collect(id, cells, candidates);
    if (tablePresentation) sourceTables.push(...tablePresentation.records.map(record => {
      const layout = restoredTables.get(record.layout);
      return layout ? { ...record, layout } : record;
    }));
    if (sheetImages.size) {
      cellImages.set(id, sheetImages);
      restrictions.add("单元格图片");
    }
    const links = readXlsxHyperlinks(worksheet, { id, cells, validations }, path, parts, sheetNames, resolveHyperlinkName);
    if (links) hyperlinkRelations.set(id, links.ids);
    const commentRelations = comments.graph?.worksheetRelations.get(path);
    const managed = new Set([...(links?.ids ?? []), ...(commentRelations ?? []), ...(tablePresentation?.ids ?? [])]);
    let sheetRelationships: ReadonlyMap<string, PackageRelationship> | undefined;
    try { sheetRelationships = drawingPartRelationships(parts, path); }
    catch { restrictions.add("工作表附加关系"); }
    // The pivot codec verifies these relationships after the source styles are available.
    for (const relation of sheetRelationships?.values() ?? []) {
      if (relation.type === pivotRoles.definition) managed.add(relation.id);
    }
    try {
      const slicers = readXlsxSlicerLinks(worksheet, "view", sheetRelationships ?? new Map());
      if (slicers.length) sheetSlicerLinks.set(id, slicers);
      for (const slicer of slicers) managed.add(slicer.id);
    } catch { restrictions.add("未支持的切片器工作表关系"); }
    let namedViews;
    try {
      const saved = readXlsxNamedViews(parts, sheetRelationships, worksheet, autoFilter, tablePresentation?.records ?? [],
        { dateSystem, differentials, resolveColor: runColor });
      if (saved) {
        if (namedViewOwners.has(saved.path)) throw new Error("命名视图部件存在多个所有者。");
        namedViewPaths.set(id, saved.path);
        namedViewOwners.set(saved.path, new Set([path]));
        managed.add(saved.relationshipId);
        namedViews = saved.views;
      }
    } catch { restrictions.add("命名工作表视图包含暂未支持的规则"); }
    const backgroundAssetId = backgrounds.add(worksheet, sheetRelationships, managed);
    if (child(worksheet, "picture") && !backgroundAssetId) restrictions.add("未支持的工作表背景");
    const managedDrawing = drawings.add(path, worksheet, id, appearance, managed,
      resources.protectChartSheets && !visibility && entries.length > 1 && !managed.size ? cells : undefined);
    if (child(worksheet, "drawing") && !managedDrawing) restrictions.add("绘图或图表");
    if (!managedDrawing && sheetRelationships && [...sheetRelationships.keys()].some(id => !managed.has(id))) restrictions.add("工作表附加关系");
    if (child(worksheet, "legacyDrawing") && !comments.graph?.legacyDrawings.has(path)) restrictions.add("未支持的旧式绘图");
    if (child(worksheet, "hyperlinks") && !links) restrictions.add("未支持的原生超链接");
    const checkboxes = readXlsxCheckboxRanges(worksheet, id, appearance, checkboxStyles?.indexes, restrictions);
    if (!conditionalFormats) restrictions.add("条件格式包含暂未支持的规则或样式");
    if (hasUnknownWorksheetExtensions(worksheet, managedValidations, conditionalFormats !== undefined)) restrictions.add("工作表扩展");
    const cellPositions = xlsxSortRestriction(worksheet, Boolean(links), Boolean(sorts.worksheet));
    if (cellPositions) sortRestrictions.set(id, `工作表「${name}」含${cellPositions}，当前无法安全排序。`);
    const unsupportedPane = xlsxFreezeRestriction(worksheet);
    if (unsupportedPane) freezeRestrictions.set(id, unsupportedPane);
    const localPrint = printBySheet.get(index) ?? [];
    let printLayout: WorkbookWorksheetPrintLayout | undefined;
    try {
      if (unknownPrintOwner) throw new Error("无法定位原文件的打印区域或标题。");
      printLayout = readXlsxPageSetup(worksheet, readXlsxPrintRanges(localPrint, name));
    } catch (cause) {
      printLayoutRestrictions.set(id, cause instanceof Error ? cause.message : "无法读取原生打印版式。");
    }
    const nativePositions = worksheetPositionRestrictions(worksheet, managedDrawing, managedMerges, managedValidations, conditionalFormats !== undefined,
      Boolean(links), Boolean(sorts.worksheet), Boolean(tablePresentation?.supported && tablePresentation.records.every(table => table.dataWritable)),
      !printLayoutRestrictions.has(id));
    const printPositions = unknownPrintOwner || Boolean(localPrint.length && !printLayout);
    const structuralReasons = [...nativePositions.axes, ...(printPositions ? ["打印区域或打印标题"] : [])];
    const shiftReasons = [...nativePositions.cells, ...(printPositions ? ["打印区域或打印标题"] : [])];
    if (structuralReasons.length) axisRestrictions.set(id, `工作表「${name}」含${structuralReasons.join("、")}，当前无法安全移动这些位置。`);
    if (shiftReasons.length) cellShiftRestrictions.set(id, `工作表「${name}」含${shiftReasons.join("、")}，当前无法安全移动单元格。`);
    const savedView = readXlsxWorksheetView(worksheet);
    const view = backgroundAssetId || printLayout || namedViews ? { ...(savedView ?? defaultWorkbookWorksheetView),
      ...(backgroundAssetId && { backgroundAssetId }), ...(printLayout && { printLayout }), ...(namedViews && { namedViews }) } : savedView;
    sheetAppearance.set(id, { ...appearance, ...(conditionalPreviews?.length && { conditionalPreviews }),
      ...(tablePresentation?.tables.length && { tables: tablePresentation.tables.map(table => restoredTables.get(table) ?? table) }) });
    const tabColor = readXlsxTabColor(worksheet, runColor);
    sheets.push({ id, name, cells, ...(visibility && { visibility }), ...(tabColor && { tabColor }), ...(dimensions && { dimensions }),
      ...(links?.hyperlinks.length && { hyperlinks: links.hyperlinks }), ...(autoFilter && { autoFilter }), ...(view && { view }), ...(merges?.length && { merges }),
      ...((sorts.worksheet || sorts.filter) && { sorts }), ...(validations?.length && { validations }),
      ...(checkboxes.length && { checkboxes }), ...(conditionalFormats?.length && { conditionalFormats }) });
  }

  if (namedViewOwners.size) {
    try { verifyXlsxPartOwnership(parts, namedViewOwners, new Map([...namedViewOwners.keys()].map(path => [path, xlsxNamedViewContentType]))); }
    catch { restrictions.add("命名工作表视图部件关系"); }
  }
  return { sheets, importedResults, numericIndexes, namedViewPaths, sourceTables, sheetAppearance, cellImages, drawings, backgrounds, hyperlinkRelations, sheetSlicerLinks,
    axisRestrictions, cellShiftRestrictions, sortRestrictions, freezeRestrictions, printLayoutRestrictions };
}
