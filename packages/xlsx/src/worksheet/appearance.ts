import type { Element } from "@xmldom/xmldom";
import { parseWorkbookRange, workbookColumns, type WorkbookAxisAppearance, type WorkbookRange, type WorkbookSheetAppearance } from "@quirekit/workbook";
import { child, children, isTrue, readIndex, readSize } from "../opc/xml";
import { primaryXlsxWorksheetView } from "./view/coordinates";

/** @param node - Source element. @param key - Dimension attribute. @param maximum - Schema limit.
 * @returns Safe size within the worksheet's supported layout range. */
function boundedSize(node: Element | undefined, key: string, maximum: number): number | undefined {
  const value = readSize(node, key);
  return value !== undefined && value <= maximum ? value : undefined;
}

/** @param node - Source row or sheet format. @param key - Point-valued attribute. @returns CSS pixels at 96 DPI. */
function rowHeight(node: Element | undefined, key: string): number | undefined {
  const points = boundedSize(node, key, 409.5);
  return points === undefined ? undefined : (points * 4) / 3;
}

/** @param row - Worksheet row element. @returns Layout override, if the row has one. */
export function readRowAppearance(row: Element): WorkbookAxisAppearance | undefined {
  const size = rowHeight(row, "ht");
  const autoHeight = size !== undefined && !isTrue(row.getAttribute("customHeight"));
  const hidden = isTrue(row.getAttribute("hidden"));
  const style = ["0", "false"].includes(row.getAttribute("customFormat") ?? "") ? undefined : readIndex(row, "s");
  return size !== undefined || hidden || style !== undefined || (readIndex(row, "outlineLevel") ?? 0) > 0
    ? { size, hidden, style, ...(autoHeight && { autoHeight: true }) } : undefined;
}

/** @param root - Worksheet element. @param sheetId - Stable worksheet ID.
 * @param rows - Indexed row overrides. @param cellStyles - Sparse references including formatted blanks.
 * @returns Layout and display styles for the corresponding value projection. */
export function readSheetAppearance(root: Element, sheetId: string, rows: WorkbookSheetAppearance["rows"],
  cellStyles: WorkbookSheetAppearance["cellStyles"]): WorkbookSheetAppearance {
  const format = child(root, "sheetFormatPr");
  const cols = child(root, "cols");
  const view = primaryXlsxWorksheetView(root);
  const merged = child(root, "mergeCells");
  const merges: WorkbookRange[] = [];
  for (const node of merged ? children(merged, "mergeCell") : []) {
    const reference = node.getAttribute("ref");
    if (!reference) continue;
    try { merges.push(parseWorkbookRange(sheetId, reference)); } catch { /* Retain invalid references only in the original file. */ }
  }
  return {
    defaultRowHeight: rowHeight(format, "defaultRowHeight"), defaultColumnWidth: boundedSize(format, "defaultColWidth", 255),
    showGridlines: !["0", "false"].includes(view?.getAttribute("showGridLines") ?? ""),
    rows, cellStyles, merges,
    columns: (cols ? children(cols, "col") : []).flatMap(node => {
      const min = readIndex(node, "min"), max = readIndex(node, "max");
      if (!min || !max || max < min || max > workbookColumns) return [];
      return [{ first: min - 1, last: max - 1, size: boundedSize(node, "width", 255),
        hidden: isTrue(node.getAttribute("hidden")), style: readIndex(node, "style") }];
    })
  };
}
