import { exceedsXlsxEditBudget } from "../../worksheet/data/budget";
import { patchNumericRows } from "../../worksheet/data/patch";
import { combineWorkbookFilteredRows, hasWorkbookFilterConditions, isWorkbookAxisSplice, mapWorkbookAxisPosition, sameWorkbookAutoFilter,
  sameWorkbookCheckboxes, sameWorkbookDimensions, sameWorkbookHyperlinks, sameWorkbookMerges, sameWorkbookValidations,
  sameWorkbookWorksheetSorts, workbookLayoutHiddenRows, workbookPositionEdits, type WorkbookSheet } from "@quirekit/workbook";
import { parsePart, rootOf, spreadNs, writePart } from "../../opc/xml";
import { relocateWorksheet, relocateWorksheetBaseline } from "../../worksheet/axis";
import { xlsxCheckboxFormatting } from "../../worksheet/checkbox/formats";
import { writeXlsxCheckboxRanges } from "../../worksheet/checkbox/ranges";
import { writeXlsxConditionalFormats } from "../../worksheet/conditional/write";
import { writeXlsxWorksheetDimensions } from "../../worksheet/dimensions/write";
import { needsXlsxFilterVisibility, writeXlsxFilterVisibility } from "../../worksheet/filters/visibility";
import { writeXlsxAutoFilter } from "../../worksheet/filters/write";
import { includeXlsxSpillOutputs } from "../../worksheet/formula/spill-write";
import { preservedForecastCells } from "../../worksheet/formula/forecast";
import { writeXlsxHyperlinks } from "../../worksheet/hyperlinks/write";
import { writeXlsxMerges, xlsxMergesForWrite } from "../../worksheet/merge";
import { writeXlsxWorksheetOutline } from "../../worksheet/outline/write";
import { discardXlsxAutomaticPrintBreaks } from "../../worksheet/print/breaks";
import { writeXlsxPageSetup } from "../../worksheet/print/setup";
import { writeXlsxWorksheetSorts } from "../../worksheet/sort/write";
import { writeXlsxValidations } from "../../worksheet/validation/write";
import { writeXlsxTabColor } from "../../worksheet/view/tab-color";
import { sameXlsxWorksheetView, writeXlsxWorksheetView } from "../../worksheet/view/write";
import { sheetChanges, writeWorksheet } from "../../worksheet/write";
import type { XlsxPackage } from "../types";
import type { XlsxWorksheetWriteBasis } from "./types";

/** @param source - Native workbook parts and their baseline bindings. @param parts - Staged archive.
 * @param sheets - Authored sheets in final workbook order. @param basis - Shared layout and cache inputs for this save.
 * @returns Sheets whose layout has changed for drawing repositioning. */
export function writeXlsxWorksheetParts(source: XlsxPackage, parts: Record<string, Uint8Array>,
  sheets: readonly WorkbookSheet[], basis: XlsxWorksheetWriteBasis): ReadonlySet<string> {
  const { options, writeInputs, paths, originals, positions, appearance, printChanges, ruleChanges,
    progress, oldArrays, newArrays, priorTableFilters, tableFilters, names, namedLocations, oldLocations,
    renamedSheets, supportsExternalFormula, styles, imageIndex, retainedResultsAt, addFilterStyle } = basis;
  const revisedDrawingLayout = new Set<string>();
  for (const sheet of sheets) {
    const path = paths.get(sheet.id);
    if (!path) throw new Error(`工作表 ${sheet.name} 在原文件中找不到对应的部件。`);
    const retained = originals.get(sheet.origin?.sheetId ?? sheet.id);
    const sortsChanged = !sameWorkbookWorksheetSorts(retained?.sorts, sheet.sorts);
    const tabColorChanged = retained?.tabColor !== sheet.tabColor;
    const viewChanged = !sameXlsxWorksheetView(retained?.view, sheet.view);
    const dimensionsChanged = !sameWorkbookDimensions(retained?.dimensions, sheet.dimensions);
    const validationsChanged = !sameWorkbookValidations(retained?.validations, sheet.validations)
      || Boolean(renamedSheets.size && sheet.validations?.some(({ definition }) => {
        if (definition.type !== "list") return false;
        const { source } = definition;
        const sheetId = source.kind === "range" ? source.sheetId : source.kind === "name" ? source.scopeSheetId : undefined;
        return sheetId !== undefined && renamedSheets.has(sheetId);
      }));
    const checkboxesChanged = !sameWorkbookCheckboxes(retained?.checkboxes, sheet.checkboxes);
    const conditionalChanged = ruleChanges.has(sheet.id);
    const mergesChanged = !sameWorkbookMerges(retained?.merges, sheet.merges);
    const edits = [...(retained ? workbookPositionEdits(sheet.origin) : []), ...positions.filter(edit => edit.sheetId === sheet.id)];
    const original = relocateWorksheetBaseline(retained && { ...retained, id: sheet.id }, edits);
    const previousFilters = priorTableFilters.get(retained?.id ?? sheet.id) ?? [];
    const nextFilters = tableFilters.get(sheet.id) ?? [];
    const filterChanged = !sameWorkbookAutoFilter(retained?.autoFilter, sheet.autoFilter)
      || previousFilters.length !== nextFilters.length || previousFilters.some((filter, index) => !sameWorkbookAutoFilter(filter, nextFilters[index]))
      || Boolean(writeInputs && (hasWorkbookFilterConditions(sheet.autoFilter) || nextFilters.length))
      || Boolean((edits.length || dimensionsChanged) && (retained?.autoFilter || sheet.autoFilter));
    if (dimensionsChanged || filterChanged || edits.length) revisedDrawingLayout.add(sheet.id);
    const delta = writeInputs ? sheetChanges(original, sheet, supportsExternalFormula) : undefined;
    const changes = delta?.rows ?? new Map();
    const preserved = delta?.hasForecast && original && !edits.length && !sheet.origin && !oldArrays.has(sheet.id) && !newArrays.has(sheet.id)
      ? preservedForecastCells(original, changes, options.result) : undefined;
    if (writeInputs) includeXlsxSpillOutputs(changes, sheet,
      oldArrays.get(retained?.id ?? sheet.id) ?? [], newArrays.get(sheet.id) ?? [], edits);
    const priorLinks = source.hyperlinkRelations?.get(sheet.id);
    const hasTextLinks = sheet.validations?.some(rule => rule.definition.type === "email" || rule.definition.type === "url");
    const linksChanged = !sameWorkbookHyperlinks(retained?.hyperlinks, sheet.hyperlinks)
      || Boolean(renamedSheets.size && sheet.hyperlinks?.some(({ hyperlink: { target } }) =>
        target.kind === "worksheet" && renamedSheets.has(target.range.sheetId)))
      || sheet.hyperlinks?.some(({ hyperlink: { target } }) => target.kind === "definedName"
        && oldLocations.get(target.nameId) !== namedLocations.get(target.nameId))
      || Boolean((priorLinks || hasTextLinks || sheet.hyperlinks?.length)
        && (changes.size || edits.length || validationsChanged || !source.sheetPaths.has(sheet.id)));
    const { formats: formatting, sparse } = styles ? xlsxCheckboxFormatting(sheet, appearance, source.checkboxStyles?.indexes, styles.add, options.result)
      : { formats: new Map<number, Map<number, number>>(), sparse: [] };
    if (changes.size === 0 && formatting.size === 0 && edits.length === 0 && !filterChanged && !sortsChanged && !viewChanged && !dimensionsChanged
      && !tabColorChanged && !mergesChanged && !validationsChanged && !checkboxesChanged && !conditionalChanged && !linksChanged && !printChanges.has(sheet.id)) continue;
    const merges = xlsxMergesForWrite(sheet);
    const numeric = source.numericIndexes?.get(sheet.id);
    if (numeric) {
      if (!formatting.size && !edits.length && !filterChanged && !sortsChanged && !viewChanged && !dimensionsChanged
        && !tabColorChanged && !mergesChanged && !validationsChanged && !checkboxesChanged && !conditionalChanged && !linksChanged
        && !printChanges.has(sheet.id) && !oldArrays.size && !newArrays.size) {
        const patched = patchNumericRows(parts[path]!, path, numeric, sheet.id, changes, options, source.rowCalculation, preserved);
        if (patched) { parts[path] = patched; continue; }
      }
      // Never turn an admitted dense sheet into a full DOM for an unsupported structural write.
      if (source.rowCalculation || exceedsXlsxEditBudget(0, parts[path]!.byteLength, retained?.cells.length ?? 0, 0)) throw new Error("此大表的修改需要重建整张工作表，请撤销结构或格式修改后再保存。");
    }
    const document = parsePart(parts[path], path);
    const filteredRows = combineWorkbookFilteredRows([sheet.autoFilter, ...nextFilters]);
    if (edits.length) relocateWorksheet(document, edits);
    if (changes.size || formatting.size || edits.length) writeWorksheet(document, sheet.id, changes, options, formatting, imageIndex,
      retainedResultsAt(sheet.id), preserved);
    if (sheet.dimensions && (dimensionsChanged || edits.length)) {
      writeXlsxWorksheetDimensions(rootOf(document, spreadNs, "worksheet"), sheet.dimensions, filteredRows);
    }
    if ((retained?.dimensions?.outline || sheet.dimensions?.outline) && (dimensionsChanged || edits.length || filterChanged)) {
      writeXlsxWorksheetOutline(rootOf(document, spreadNs, "worksheet"), sheet, appearance?.sheets.get(sheet.id), filteredRows);
    }
    if (viewChanged) writeXlsxWorksheetView(rootOf(document, spreadNs, "worksheet"), retained?.view, sheet.view);
    if (tabColorChanged) writeXlsxTabColor(rootOf(document, spreadNs, "worksheet"), sheet.tabColor);
    if (printChanges.has(sheet.id) || edits.some(isWorkbookAxisSplice) || dimensionsChanged || filterChanged) {
      const worksheet = rootOf(document, spreadNs, "worksheet");
      const before = retained?.view?.printLayout, after = sheet.view?.printLayout;
      if (printChanges.has(sheet.id)) writeXlsxPageSetup(worksheet, before, after);
      else if (!source.printLayoutRestrictions?.has(retained?.id ?? sheet.id)) discardXlsxAutomaticPrintBreaks(worksheet);
    }
    if (mergesChanged) writeXlsxMerges(rootOf(document, spreadNs, "worksheet"), merges);
    if (validationsChanged) writeXlsxValidations(rootOf(document, spreadNs, "worksheet"), sheet.id, sheet.validations, names);
    if (linksChanged) writeXlsxHyperlinks(rootOf(document, spreadNs, "worksheet"), path, parts, sheet, priorLinks, names, namedLocations);
    if (checkboxesChanged || sheet.checkboxes?.length) writeXlsxCheckboxRanges(rootOf(document, spreadNs, "worksheet"), sparse);
    if (conditionalChanged) writeXlsxConditionalFormats(rootOf(document, spreadNs, "worksheet"), sheet.id, sheet.conditionalFormats ?? [], style => {
      if (!styles) throw new Error("条件格式缺少差异样式表。");
      return styles.addDifferential(style);
    }, progress.get(sheet.id));
    if (filterChanged) {
      let hidden = combineWorkbookFilteredRows([retained?.autoFilter, ...previousFilters]);
      for (const edit of edits) if (isWorkbookAxisSplice(edit) && edit.axis === "row") {
        hidden = hidden.flatMap(row => {
          const moved = mapWorkbookAxisPosition(row, edit);
          return moved === null ? [] : [moved];
        });
      }
      const layout = workbookLayoutHiddenRows(appearance?.sheets.get(sheet.id), sheet.dimensions);
      writeXlsxAutoFilter(document, hidden, sheet, nextFilters, layout, options, addFilterStyle);
    } else if ((formatting.size || conditionalChanged) && (hasWorkbookFilterConditions(sheet.autoFilter) || nextFilters.length)) {
      // Style-only saves can change how saved hidden rows match the original criteria.
      const active = [...(hasWorkbookFilterConditions(sheet.autoFilter) ? [sheet.autoFilter] : []), ...nextFilters];
      const layout = workbookLayoutHiddenRows(appearance?.sheets.get(sheet.id), sheet.dimensions);
      if (active.length > 1 || active.some(filter => needsXlsxFilterVisibility(sheet, layout, options, filter))) {
        writeXlsxFilterVisibility(rootOf(document, spreadNs, "worksheet"), active, layout);
      }
    }
    if (sortsChanged || filterChanged) writeXlsxWorksheetSorts(document, retained, sheet, filterChanged, addFilterStyle);
    parts[path] = writePart(document);
  }

  return revisedDrawingLayout;
}
