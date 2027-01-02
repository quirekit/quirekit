import { projectWorkbookAppearance, retainWorkbookFormulaResults, sameWorkbookConditionalFormats, sameWorkbookPrintLayout,
  sameWorkbookValidations, workbookPositionEdits, workbookProgressRules, type WorkbookFormulaSpill, type WorkbookSnapshot } from "@quirekit/workbook";
import { writeWorkbookComments } from "../comments/package/write";
import { writeWorkbookDrawings } from "../drawing/write/workbook";
import { xlsxExternalFormulaCheck, xlsxExternalLinksChanged } from "../external-links/formulas";
import { writeXlsxExternalLinks } from "../external-links/write";
import { writeWorkbookCellImages } from "../image/write";
import { removeXlsxArrayMetadataPart, writeXlsxArrayMetadataPart } from "../metadata/package";
import { relationshipsPath } from "../opc/relationships";
import { child, children, contentTypeNs, packageRelationshipNs, parsePart, rootOf, spreadNs, writePart } from "../opc/xml";
import { writeWorkbookPivots } from "../pivot/package/write";
import type { XlsxDifferentialStyle } from "../styles/types";
import { createXlsxStyleWriter } from "../styles/write";
import { removeXlsxStructuredTables } from "../table/remove";
import { writeWorkbookStructuredTables, xlsxTableFiltersBySheet } from "../table/write";
import type { XlsxWriteOptions } from "../types";
import { writeWorkbookNamedViews } from "../worksheet/view/named/write";
import { writeWorkbookBackgrounds } from "../worksheet/background/write";
import { xlsxNamedHyperlinkLocations } from "../worksheet/hyperlinks/location";
import { ensurePrimaryWorkbookView, sameXlsxWorksheetView } from "../worksheet/view/write";
import { writeXlsxCalculationSettings } from "./calculation-metadata";
import { registerXlsxCheckboxes } from "./checkboxes";
import { sameXlsxDashboards, writeXlsxDashboards } from "./dashboard";
import { sameXlsxReconciliationRules, writeXlsxReconciliationRules } from "./assembly/reconciliation";
import { sameXlsxMergeRecipes, writeXlsxMergeRecipes } from "./assembly/merge";
import { writeWorkbookDefinedNames } from "./names/defined";
import { writeFilterDatabaseNames } from "./names/filter";
import { writeXlsxPrintRanges } from "./names/print-layout";
import { createXlsxPacker } from "./save/capacity";
import { writeXlsxWorksheetParts } from "./save/worksheets";
import { registerXlsxStyles } from "./styles";
import type { XlsxPackage } from "./types";
import { sameWorksheetDirectory, writeWorksheetDirectory } from "./worksheets";

/**
 * @param source - Read or newly created package.
 * @param snapshot - Committed workbook.
 * @param writeOptions - Optional calculated value source.
 * @param writeInputs - Also write cell inputs and refresh calculation caches.
 * @returns XLSX package with cell data and consistent dependencies.
 */
export function writeXlsxPackage(
  source: XlsxPackage, snapshot: WorkbookSnapshot, writeOptions: XlsxWriteOptions = {}, writeInputs = true
): Uint8Array {
  const pack = createXlsxPacker(snapshot, writeInputs, writeOptions.checkOpenCapacity === true, source);
  const retained = retainWorkbookFormulaResults(snapshot);
  const options: XlsxWriteOptions = retained ? {
    ...writeOptions,
    /** @param address - Cell written to the native package. @returns Its published result, or the host's ordinary value reader. */
    result: address => retained.read(address) ?? writeOptions.result?.(address) ?? { status: "unavailable" }
  } : writeOptions;
  const oldArrays = spillSheets(source.baseline?.formulaResults?.flatMap(entry => entry.spill ? [entry.spill] : []) ?? []);
  const newArrays = spillSheets(retained?.spills.entries ?? []);
  const parts = { ...source.parts };
  const supportsExternalFormula = xlsxExternalFormulaCheck(snapshot.externalLinks);
  removeXlsxStructuredTables(source, parts, snapshot);
  const originals = new Map(source.baseline?.sheets.map(sheet => [sheet.id, sheet]));
  const priorTableFilters = xlsxTableFiltersBySheet(source.baseline?.structuredTables);
  const tableFilters = xlsxTableFiltersBySheet(snapshot.structuredTables ?? source.baseline?.structuredTables);
  const names = new Map(snapshot.sheets.map(sheet => [sheet.id, sheet.name]));
  const namedLocations = xlsxNamedHyperlinkLocations(snapshot.definedNames, names);
  const oldLocations = xlsxNamedHyperlinkLocations(source.baseline?.definedNames, new Map(source.baseline?.sheets.map(({ id, name }) => [id, name])));
  const renamedSheets = new Set(snapshot.sheets.filter(sheet => originals.has(sheet.id) && originals.get(sheet.id)?.name !== sheet.name)
    .map(sheet => sheet.id));
  const positions = source.baseline ? workbookPositionEdits(snapshot) : [];
  const appearance = projectWorkbookAppearance(source.appearance, positions, snapshot.sheets);
  const viewsChanged = snapshot.sheets.some(sheet => !sameXlsxWorksheetView(originals.get(sheet.origin?.sheetId ?? sheet.id)?.view, sheet.view));
  const printChanges = new Set(snapshot.sheets.filter(sheet => !sameWorkbookPrintLayout(
    originals.get(sheet.origin?.sheetId ?? sheet.id)?.view?.printLayout, sheet.view?.printLayout)).map(sheet => sheet.id));
  const directoryChanged = source.baseline && !sameWorksheetDirectory(source.baseline.sheets, snapshot.sheets);
  const dashboardsChanged = !sameXlsxDashboards(source.baseline?.sheets, snapshot.sheets);
  const reconciliationRulesChanged = !sameXlsxReconciliationRules(source.baseline?.sheets, snapshot.sheets);
  const mergeRecipesChanged = !sameXlsxMergeRecipes(source.baseline?.tableMergeRecipes, snapshot.tableMergeRecipes);
  // A settings-only edit must both acquire the workbook part and put it back without refreshing cell caches.
  const workbookChanged = directoryChanged || printChanges.size > 0 || mergeRecipesChanged || dashboardsChanged || reconciliationRulesChanged;
  const workbookXml = writeInputs || viewsChanged || workbookChanged
    ? parsePart(writePart(source.workbookXml), source.workbookPath) : undefined;
  const workbook = workbookXml && rootOf(workbookXml, spreadNs, "workbook");
  const paths = directoryChanged && workbook ? writeWorksheetDirectory(workbook, source, parts, snapshot.sheets) : source.sheetPaths;
  const progress = new Map(snapshot.sheets.map(sheet => [sheet.id, workbookProgressRules(sheet.validations)]));
  const ruleChanges = new Set(snapshot.sheets.filter(sheet => {
    const original = originals.get(sheet.origin?.sheetId ?? sheet.id);
    return !sameWorkbookConditionalFormats(original?.conditionalFormats, sheet.conditionalFormats)
      || !sameWorkbookValidations(workbookProgressRules(original?.validations), progress.get(sheet.id));
  }).map(sheet => sheet.id));
  const hasCheckboxes = snapshot.sheets.some(sheet => sheet.checkboxes?.length);
  const tableSortColors = (snapshot.structuredTables ?? source.baseline?.structuredTables)?.some(table =>
    Object.values(table.sorts ?? {}).some(state => state?.keys.some(key => "source" in key)));
  const stylePath = hasCheckboxes || source.checkboxStyles || tableSortColors || snapshot.sheets.some(sheet => sheet.formats?.length
    || [sheet.autoFilter, ...(tableFilters.get(sheet.id) ?? [])].some(filter => filter?.columns.some(({ rule }) => rule.kind === "color"))
    || Object.values(sheet.sorts ?? {}).some(state => state?.keys.some(key => "source" in key))
    || ((sheet.conditionalFormats?.length || progress.get(sheet.id)?.length) && ruleChanges.has(sheet.id)))
    ? registerXlsxStyles(source, parts) : undefined;
  const complement = hasCheckboxes ? registerXlsxCheckboxes(source, parts) : undefined;
  const styles = stylePath ? createXlsxStyleWriter(parts[stylePath], stylePath, complement) : undefined;
  /** @param style - Color used by a native data criterion. @returns The differential style index in the styles part. */
  function addFilterStyle(style: XlsxDifferentialStyle): number {
    if (!styles) throw new Error("颜色条件缺少差异样式表。");
    return styles.addDifferential(style);
  }
  if (writeInputs) removeXlsxArrayMetadataPart(parts, source.workbookPath, source.arrayMetadata);
  const imageIndex = writeInputs ? writeWorkbookCellImages(source, parts, snapshot) : undefined;
  if (writeInputs && newArrays.size) writeXlsxArrayMetadataPart(parts, source.workbookPath);

  // Sheet parts claim their shared style indices first. The drawing and workbook-level parts then follow final sheet positions.
  const revisedDrawingLayout = writeXlsxWorksheetParts(source, parts, snapshot.sheets, { options, writeInputs, paths, originals, positions,
    appearance, printChanges, ruleChanges, progress, oldArrays, newArrays, priorTableFilters, tableFilters, names,
    namedLocations, oldLocations, renamedSheets, supportsExternalFormula, styles, imageIndex, retainedResultsAt, addFilterStyle });
  writeWorkbookDrawings(source, parts, paths, snapshot, options, writeInputs, revisedDrawingLayout);
  writeWorkbookBackgrounds(source, parts, paths, snapshot);
  writeWorkbookComments(source, parts, snapshot, paths);
  const tableSerials = writeWorkbookStructuredTables(source, parts, snapshot, paths, addFilterStyle);
  writeWorkbookNamedViews(source, parts, paths, snapshot, tableSerials);
  if (styles && stylePath) parts[stylePath] = writePart(styles.document);
  if (!workbookXml || !workbook) return pack(parts);
  const addedView = viewsChanged && ensurePrimaryWorkbookView(workbook);
  if (mergeRecipesChanged) writeXlsxMergeRecipes(workbook, snapshot.sheets, snapshot.tableMergeRecipes ?? []);
  if (dashboardsChanged) writeXlsxDashboards(workbook, snapshot.sheets);
  if (reconciliationRulesChanged) writeXlsxReconciliationRules(workbook, snapshot.sheets);
  for (const [index, sheet] of snapshot.sheets.entries()) {
    if (printChanges.has(sheet.id)) writeXlsxPrintRanges(workbook, sheet, index, originals.get(sheet.origin?.sheetId ?? sheet.id));
  }
  if (!writeInputs) {
    if (addedView || workbookChanged) {
      parts[source.workbookPath] = writePart(workbookXml);
    }
    return pack(parts);
  }
  if (xlsxExternalLinksChanged(source.baseline?.externalLinks, snapshot.externalLinks)) writeXlsxExternalLinks(source, parts, workbook, snapshot.externalLinks);
  writeFilterDatabaseNames(workbook, snapshot.sheets);
  writeWorkbookDefinedNames(workbook, snapshot.definedNames ?? [], snapshot.sheets, source.pivotGraph?.slicerNames?.values());
  writeWorkbookPivots(source, parts, workbook, snapshot, paths);

  // A retained round has authoritative native caches. Other changes request a fresh calculation after open.
  const existing = child(workbook, "calcPr");
  const settings = existing ?? workbookXml.createElementNS(spreadNs, "calcPr");
  const manual = snapshot.calculationSettings?.mode === "manual";
  settings.setAttribute("fullCalcOnLoad", retained || manual ? "0" : "1");
  if (retained || manual) {
    settings.setAttribute("calcCompleted", manual && (snapshot.formulaPendingRevision !== undefined || !retained) ? "0" : "1");
    if (settings.hasAttribute("forceFullCalc")) settings.setAttribute("forceFullCalc", "0");
  }
  writeXlsxCalculationSettings(settings, snapshot.calculationSettings, source.baseline?.calculationSettings);
  if (!existing) {
    const after = children(workbook).find(node => ["oleSize", "customWorkbookViews", "pivotCaches", "smartTagPr", "smartTagTypes", "webPublishing", "fileRecoveryPr", "webPublishObjects", "extLst"].includes(node.localName ?? ""));
    workbook.insertBefore(settings, after ?? null);
  }
  parts[source.workbookPath] = writePart(workbookXml);
  const staleChains = [...source.relationships.values()].filter(relation => relation.type.endsWith("/calcChain"));
  if (staleChains.length > 0) {
    const relPath = relationshipsPath(source.workbookPath);
    const rels = parsePart(parts[relPath], relPath);
    const types = parsePart(parts["[Content_Types].xml"], "[Content_Types].xml");
    const content = rootOf(types, contentTypeNs, "Types");
    const paths = new Set(staleChains.map(chain => chain.path));
    const ids = new Set(staleChains.map(chain => chain.id));
    for (const path of paths) if (path !== null) delete parts[path];
    const relRoot = rootOf(rels, packageRelationshipNs, "Relationships");
    for (const relation of children(relRoot)) if (ids.has(relation.getAttribute("Id") ?? "")) relRoot.removeChild(relation);
    for (const node of children(content, "Override")) {
      if (paths.has((node.getAttribute("PartName") ?? "").replace(/^\//u, ""))) content.removeChild(node);
    }
    parts[relPath] = writePart(rels);
    parts["[Content_Types].xml"] = writePart(types);
  }
  return pack(parts);

  /** @param sheetId - Target sheet. @returns Current array lookup when its result cells need to be written. */
  function retainedResultsAt(sheetId: string) {
    return writeInputs && newArrays.has(sheetId) ? retained?.spills.at : undefined;
  }
}

/** @param entries - Authored formula outputs. @returns The source or destination arrays grouped by sheet. */
function spillSheets(entries: readonly WorkbookFormulaSpill[]) {
  const grouped = new Map<string, WorkbookFormulaSpill[]>();
  for (const entry of entries) {
    const values = grouped.get(entry.range.sheetId) ?? [];
    values.push(entry);
    grouped.set(entry.range.sheetId, values);
  }
  return grouped;
}
