import { defaultWorkbookDimensions, workbookManualHiddenRows, workbookOutlineHidden, workbookOutlineKey, workbookOutlineSpanAt,
  type WorkbookAxisOutline, type WorkbookDimensionAxis, type WorkbookAxisSpan, type WorkbookSheet, type WorkbookSheetAppearance } from "@quirekit/workbook";
import type { Element } from "@xmldom/xmldom";
import { child, children, spreadNs } from "../../opc/xml";
import { appendOrdered, indexRows } from "../positions";
import { writeXlsxOutlineColumns, xlsxManuallyHiddenColumns } from "./columns";
import { writeXlsxOutlineMetadata } from "./metadata";
import { inferXlsxNativeFolds, readXlsxNativeOutline, xlsxOutlineMarker, xlsxSummaryAttribute } from "./native";
import type { XlsxOutlineAxisMetadata } from "./types";

/** @param root - Worksheet in final coordinates. @param sheet - Authoritative worksheet state. */
function writeProperties(root: Element, sheet: WorkbookSheet): void {
  const document = root.ownerDocument!;
  const outline = sheet.dimensions?.outline;
  if (outline) {
    let properties = child(root, "sheetPr");
    if (!properties) {
      properties = document.createElementNS(spreadNs, "sheetPr");
      root.insertBefore(properties, root.firstChild);
    }
    let layout = child(properties, "outlinePr");
    if (!layout) {
      layout = document.createElementNS(spreadNs, "outlinePr");
      properties.insertBefore(layout, child(properties, "pageSetUpPr") ?? null);
    }
    for (const axis of ["row", "column"] as const) {
      const settings = outline[axis];
      if (settings) layout.setAttribute(xlsxSummaryAttribute(axis), settings.summaryBefore ? "0" : "1");
    }
  }
  let format = child(root, "sheetFormatPr");
  if (!format && outline) {
    format = document.createElementNS(spreadNs, "sheetFormatPr");
    format.setAttribute("defaultRowHeight", String(defaultWorkbookDimensions.row));
    root.insertBefore(format, children(root).find(node => node.localName === "cols" || node.localName === "sheetData") ?? null);
  }
  for (const [axis, key] of [["row", "outlineLevelRow"], ["column", "outlineLevelCol"]] as const) {
    const level = outline?.[axis]?.levels.reduce((maximum, entry) => Math.max(maximum, entry.level), 0);
    if (level) format?.setAttribute(key, String(level));
    else format?.removeAttribute(key);
  }
}

/** @param root - Worksheet with existing row elements. @param outline - Committed row grouping.
 * @param manual - Hand-hidden rows. @param filter - Independent filter mask. */
function writeRows(root: Element, outline: WorkbookAxisOutline | undefined, manual: ReadonlySet<number>, filter: ReadonlySet<number>): void {
  const data = child(root, "sheetData")!;
  const document = root.ownerDocument!;
  const rows = indexRows(data);
  const changed = new Set<number>();
  for (const [row, node] of rows) if (node.hasAttribute("outlineLevel") || node.hasAttribute("collapsed")) changed.add(row);
  for (const { first, last } of outline?.levels ?? []) for (let row = first; row <= last; row++) changed.add(row);
  const markers = new Set(outline?.collapsed.map(group => xlsxOutlineMarker("row", outline.summaryBefore, group)));
  for (const marker of markers) changed.add(marker);
  const folded = workbookOutlineHidden(outline);
  for (const row of changed) {
    const node = rows.get(row) ?? document.createElementNS(spreadNs, "row");
    node.setAttribute("r", String(row + 1));
    const depth = workbookOutlineSpanAt(outline?.levels ?? [], row)?.level;
    if (depth) node.setAttribute("outlineLevel", String(depth));
    else node.removeAttribute("outlineLevel");
    if (markers.has(row)) node.setAttribute("collapsed", "1");
    else node.removeAttribute("collapsed");
    if (manual.has(row) || filter.has(row) || workbookOutlineSpanAt(folded, row)) node.setAttribute("hidden", "1");
    else node.removeAttribute("hidden");
    rows.set(row, node);
  }
  appendOrdered(data, rows);
}

/** @param root - Written native part. @param axis - Grouped axis. @param outline - Desired independent folds.
 * @param isManual - Whether a position is hand-hidden. @returns Supplemental details lost in standard SpreadsheetML. */
function metadata(root: Element, axis: WorkbookDimensionAxis, outline: WorkbookAxisOutline | undefined,
  isManual: (position: number) => boolean): XlsxOutlineAxisMetadata | undefined {
  if (!outline?.collapsed.length) return;
  const manual: WorkbookAxisSpan[] = [];
  for (const { first, last } of workbookOutlineHidden(outline)) {
    let start = -1;
    for (let position = first; position <= last; position++) {
      if (isManual(position)) {
        if (start < 0) start = position;
      } else if (start >= 0) {
        manual.push({ first: start, last: position - 1 });
        start = -1;
      }
    }
    if (start >= 0) manual.push({ first: start, last });
  }
  const inferred = inferXlsxNativeFolds(axis, readXlsxNativeOutline(root, axis)!);
  const differs = inferred.length !== outline.collapsed.length || inferred.some((group, index) =>
    workbookOutlineKey(group) !== workbookOutlineKey(outline.collapsed[index]!));
  return manual.length || differs ? { folds: outline.collapsed, manual } : undefined;
}

/** @param root - Worksheet after its positional edits. @param sheet - Outline and physical layout to persist.
 * @param appearance - Retained appearance in current coordinates, with only manual visibility.
 * @param filteredRows - Combined row mask from the worksheet and table filters. */
export function writeXlsxWorksheetOutline(root: Element, sheet: WorkbookSheet, appearance: WorkbookSheetAppearance | undefined,
  filteredRows: readonly number[]): void {
  const outline = sheet.dimensions?.outline;
  const manualRows = workbookManualHiddenRows(appearance, sheet.dimensions?.rows ?? []);
  const manualColumns = xlsxManuallyHiddenColumns(appearance, sheet.dimensions);
  writeProperties(root, sheet);
  writeRows(root, outline?.row, manualRows, new Set(filteredRows));
  writeXlsxOutlineColumns(root, outline?.column, manualColumns);
  writeXlsxOutlineMetadata(root, {
    row: metadata(root, "row", outline?.row, row => manualRows.has(row)),
    column: metadata(root, "column", outline?.column, column => !!manualColumns[column])
  });
}
