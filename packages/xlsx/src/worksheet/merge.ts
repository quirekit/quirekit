import type { Element } from "@xmldom/xmldom";
import { formatWorkbookRange, indexWorkbookMerges, parseWorkbookRange, type WorkbookRange, type WorkbookSheet, type WorkbookStoredCell } from "@quirekit/workbook";
import { hasKnownAttributes, hasKnownChildren } from "../opc/shape";
import { child, children, readIndex, spreadNs } from "../opc/xml";

const afterMerges = new Set([
  "phoneticPr", "conditionalFormatting", "dataValidations", "hyperlinks", "printOptions", "pageMargins",
  "pageSetup", "headerFooter", "rowBreaks", "colBreaks", "customProperties", "cellWatches", "ignoredErrors",
  "smartTags", "drawing", "legacyDrawing", "legacyDrawingHF", "picture", "oleObjects", "controls", "webPublishItems",
  "tableParts", "extLst"
]);

/** @param worksheet - Retained worksheet. @param sheetId - Owner of merge coordinates.
 * @param cells - Authored inputs. @returns Merge geometry and whether it can be safely rewritten. */
export function readXlsxMerges(worksheet: Element, sheetId: string, cells: readonly WorkbookStoredCell[]) {
  const containers = children(worksheet, "mergeCells");
  if (!containers.length) return { writable: true };
  const container = containers[0]!;
  const entries = children(container);
  try {
    const ranges = entries.map(node => parseWorkbookRange(sheetId, node.getAttribute("ref") ?? ""));
    const index = indexWorkbookMerges(sheetId, ranges);
    const writable = containers.length === 1 && container.namespaceURI === spreadNs && entries.length > 0
      && hasKnownAttributes(container, ["count"]) && (!container.hasAttribute("count") || readIndex(container, "count") === entries.length)
      && entries.every(node => node.namespaceURI === spreadNs && node.localName === "mergeCell"
        && hasKnownAttributes(node, ["ref"]) && hasKnownChildren(node, []))
      && !cells.some(({ row, column }) => index.covered({ sheetId, row, column }));
    return { writable, ranges: index.ranges };
  } catch {
    return { writable: false };
  }
}

/** @param sheet - Final authored inputs and geometry. @returns The validated merge rectangles to serialize. */
export function xlsxMergesForWrite({ id: sheetId, merges, cells }: WorkbookSheet): readonly WorkbookRange[] {
  if (!merges?.length) return [];
  const index = indexWorkbookMerges(sheetId, merges);
  if (cells.some(({ row, column }) => index.covered({ sheetId, row, column }))) {
    throw new Error("合并区域的覆盖格包含输入，无法安全写入 XLSX。");
  }
  return index.ranges;
}

/** @param worksheet - Final cell positions in the native sheet. @param ranges - Validated merge rectangles at the same revision. */
export function writeXlsxMerges(worksheet: Element, ranges: readonly WorkbookRange[]): void {
  const original = child(worksheet, "mergeCells");
  if (!ranges.length) {
    if (original) worksheet.removeChild(original);
    return;
  }
  const document = worksheet.ownerDocument!;
  const container = document.createElementNS(spreadNs, "mergeCells");
  container.setAttribute("count", String(ranges.length));
  for (const range of ranges) {
    const item = document.createElementNS(spreadNs, "mergeCell");
    item.setAttribute("ref", formatWorkbookRange(range));
    container.appendChild(item);
  }
  if (original) worksheet.replaceChild(container, original);
  else worksheet.insertBefore(container, children(worksheet).find(node => afterMerges.has(node.localName ?? "")) ?? null);
}
