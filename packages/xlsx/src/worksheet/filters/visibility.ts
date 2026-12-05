import type { Element } from "@xmldom/xmldom";
import { workbookLiteralResult, compileWorkbookRowFilter, copyWorkbookAutoFilter, formatWorkbookRange, indexWorkbookRanges, parseWorkbookRange, workbookColumns,
  type WorkbookAutoFilter, type WorkbookCellResult, type WorkbookRange, type WorkbookSheet } from "@quirekit/workbook";
import { child, children, isTrue, spreadNs } from "../../opc/xml";
import type { XlsxWriteOptions } from "../../types";
import { indexRows } from "../positions";
import { isXlsxOutlineMetadata } from "../outline/metadata";
import { isXlsxCheckboxRanges } from "../checkbox/ranges";
import { isXlsxCommentRangeExtension } from "../../comments/package/ranges";
import { isXlsxValidationExtension } from "../validation/extended";
import { isXlsxListOptionsExtension } from "../validation/list-options/portable";
import { isXlsxConditionalExtension } from "../conditional/extensions";
import { isXlsxSlicerViewExtension } from "../../pivot/slicer/xml";
import type { XlsxFilterVisibility } from "./types";

const visibilityNamespace = "urn:quirekit:spreadsheet:filter-visibility:1";

/** @param node - Worksheet extension. @returns Whether it preserves this codec's known row ownership. */
function isVisibility(node: Element): boolean {
  return node.localName === "ext" && node.getAttribute("uri") === visibilityNamespace;
}

/** @param worksheet - Native worksheet part. @param sheetId - Owner of the saved criteria.
 * @returns Advanced criteria from a known visibility extension. Native names and masks are checked independently. */
export function readXlsxAdvancedFilter(worksheet: Element, sheetId: string): WorkbookAutoFilter | undefined {
  const extensions = child(worksheet, "extLst");
  const details = extensions && children(extensions).find(isVisibility);
  const advanced = details ? children(details).filter(item => item.hasAttribute("advancedUnique")) : [];
  if (!advanced.length) return;
  const entry = advanced[0]!;
  const unique = entry.getAttribute("advancedUnique");
  if (advanced.length !== 1 || entry.namespaceURI !== visibilityNamespace || entry.localName !== "visibility"
    || unique !== "0" && unique !== "1" || child(worksheet, "autoFilter")
    || !isTrue(child(worksheet, "sheetPr")?.getAttribute("filterMode"))) throw new Error("无效的高级筛选状态。");
  const range = parseWorkbookRange(sheetId, entry.getAttribute("ref") ?? "");
  const reference = entry.getAttribute("criteria");
  const criteria = reference ? parseWorkbookRange(sheetId, reference) : undefined;
  return copyWorkbookAutoFilter({ range, columns: [], hiddenRows: [], advanced: { uniqueOnly: unique === "1", ...(criteria && { criteria }) } });
}

/** @param worksheet - Native worksheet. @param managedValidations - Any validation extension was fully decoded.
 * @param managedConditional - Conditional extensions were fully paired and decoded.
 * @returns Whether there are unsupported extension semantics. */
export function hasUnknownWorksheetExtensions(worksheet: Element, managedValidations: boolean, managedConditional = false): boolean {
  const extensions = child(worksheet, "extLst");
  return extensions !== undefined && children(extensions).some(node => !isVisibility(node) && !isXlsxCheckboxRanges(node)
    && !isXlsxOutlineMetadata(node) && !isXlsxCommentRangeExtension(node) && !isXlsxSlicerViewExtension(node)
    && !(managedValidations && (isXlsxValidationExtension(node) || isXlsxListOptionsExtension(node)))
    && !(managedConditional && isXlsxConditionalExtension(node)));
}

/** @param worksheet - Source sheet. @param filters - Recognized active filter scopes.
 * @returns Row attribution only when every scope and the union of native hidden bits agree. */
export function readXlsxFilterVisibility(worksheet: Element, filters: readonly WorkbookAutoFilter[]): ReadonlyMap<WorkbookAutoFilter, XlsxFilterVisibility> | undefined {
  const extensions = child(worksheet, "extLst");
  const data = child(worksheet, "sheetData");
  const record = extensions && children(extensions).find(isVisibility);
  if (!data || !record || !filters.length) return;
  const payloads = children(record);
  const byRef = new Map(filters.map(filter => [formatWorkbookRange(filter.range), filter]));
  if (payloads.length !== filters.length || byRef.size !== filters.length) return;

  const manual = new Set<number>();
  const expected = new Set<number>();
  const states = new Map<WorkbookAutoFilter, XlsxFilterVisibility>();
  const areas = filters.flatMap(({ range }) => range.endRow > range.startRow ? [{ ...range, startRow: range.startRow + 1 }] : [])
    .sort((a, b) => a.startRow - b.startRow);
  const covers = indexWorkbookRanges(areas, range => range);
  for (const payload of payloads) {
    if (payload.namespaceURI !== visibilityNamespace || payload.localName !== "visibility") return;
    const filter = byRef.get(payload.getAttribute("ref") ?? "");
    if (!filter || states.has(filter)) return;
    const independent = decodeRows(payload.getAttribute("manual") ?? "", filter.range);
    const filtered = decodeRows(payload.getAttribute("filtered") ?? "", filter.range);
    if (!independent || !filtered) return;
    for (const row of independent) { manual.add(row); expected.add(row); }
    for (const row of filtered) expected.add(row);
    states.set(filter, { manual, filtered });
  }

  const sheetId = filters[0]!.range.sheetId;
  for (const [row, node] of indexRows(data)) {
    if (isTrue(node.getAttribute("hidden")) && covers({ sheetId, startRow: row, endRow: row, startColumn: 0, endColumn: workbookColumns - 1 }, () => true)
      && !expected.delete(row)) return;
  }
  return expected.size === 0 ? states : undefined;
}

/** @param sheet - Authored cells and last-applied filter. @param manual - Independently hidden rows.
 * @param options - Formula results written at this revision. @param filter - One active filter on the worksheet.
 * @returns Whether a reader needs extra information beyond native filter criteria and row flags. */
export function needsXlsxFilterVisibility(sheet: WorkbookSheet, manual: ReadonlySet<number>, options: XlsxWriteOptions,
  filter = sheet.autoFilter): boolean {
  if (filter?.advanced) return true;
  if (!filter?.columns.length) return false;
  const { range, hiddenRows } = filter;
  const filtered = new Set(hiddenRows);
  const hidden = new Set(hiddenRows);
  for (const row of manual) {
    if (row <= range.startRow || row > range.endRow) continue;
    if (filtered.has(row)) return true;
    hidden.add(row);
  }
  if (!hidden.size) return false;
  // A format edit can change date, color and icon matches before reapplying the saved row mask.
  if (filter.columns.some(({ rule, cutoff }) => rule.kind === "color" || rule.kind === "icon" || rule.kind === "relativeDate" || rule.kind === "values" && rule.dates?.length
    || rule.kind === "rank" && cutoff === undefined)) return true;

  // The reader classifies only rows carrying a native hidden flag. Use the values it will see after save.
  const columns = new Set(filter.columns.map(entry => entry.column));
  const values = new Map<number, Map<number, WorkbookCellResult>>();
  for (const { row, column, input } of sheet.cells) {
    if (!hidden.has(row) || !columns.has(column)) continue;
    const result = input.kind === "formula" ? options.result?.({ sheetId: sheet.id, row, column })
      : workbookLiteralResult(input);
    if (!result || result.status !== "error" && (result.status !== "value" || result.value === null)) return true;
    const cells = values.get(row) ?? new Map<number, WorkbookCellResult>();
    cells.set(column, result);
    values.set(row, cells);
  }
  const matches = compileWorkbookRowFilter(filter.columns);
  for (const row of hidden) {
    const cells = values.get(row);
    const wouldBeFiltered = !matches(column => cells?.get(column) ?? { status: "value", value: null });
    if (wouldBeFiltered !== filtered.has(row)) return true;
  }
  return false;
}

/** @param text - Space-delimited zero-based rows or closed intervals. @param range - Active filter scope.
 * @returns Valid bounded positions or undefined for an inconsistent extension. */
function decodeRows(text: string, range: WorkbookRange): Set<number> | undefined {
  const rows = new Set<number>();
  let previous = range.startRow;
  if (!text) return rows;
  for (const directive of text.split(" ")) {
    const interval = /^(\d+)(?:-(\d+))?$/u.exec(directive);
    if (!interval) return;
    const start = Number(interval[1]), end = Number(interval[2] ?? interval[1]);
    if (start <= previous || end < start || end > range.endRow) return;
    for (let row = start; row <= end; row++) rows.add(row);
    previous = end;
  }
  return rows;
}

/** @param rows - Hidden positions to serialize. @returns Compact ordered intervals independent of row density. */
function encodeRows(rows: Iterable<number>): string {
  const spans: number[][] = [];
  for (const row of [...rows].sort((a, b) => a - b)) {
    const last = spans.at(-1);
    if (last && last[1]! + 1 === row) last[1] = row;
    else spans.push([row, row]);
  }
  return spans.map(([start, end]) => start === end ? String(start) : `${start}-${end}`).join(" ");
}

/** @param worksheet - Native sheet. @param filters - Independent scopes and last applied rows.
 * @param manuallyHidden - Physical layout-hidden rows at this revision. */
export function writeXlsxFilterVisibility(
  worksheet: Element, filters: readonly WorkbookAutoFilter[], manuallyHidden: ReadonlySet<number>
): void {
  let extensions = child(worksheet, "extLst");
  const earlier = extensions && children(extensions).find(isVisibility);
  if (extensions && earlier) extensions.removeChild(earlier);
  if (!filters.length) {
    if (extensions && children(extensions).length === 0) worksheet.removeChild(extensions);
    return;
  }
  const document = worksheet.ownerDocument!;
  if (!extensions) {
    extensions = document.createElementNS(spreadNs, "extLst");
    worksheet.appendChild(extensions);
  }
  const record = document.createElementNS(spreadNs, "ext");
  record.setAttribute("uri", visibilityNamespace);
  for (const filter of filters) {
    const data = document.createElementNS(visibilityNamespace, "qkf:visibility");
    data.setAttribute("ref", formatWorkbookRange(filter.range));
    data.setAttribute("filtered", encodeRows(filter.hiddenRows));
    data.setAttribute("manual", encodeRows([...manuallyHidden].filter(row => row > filter.range.startRow && row <= filter.range.endRow)));
    if (filter.advanced) {
      data.setAttribute("advancedUnique", filter.advanced.uniqueOnly ? "1" : "0");
      if (filter.advanced.criteria) data.setAttribute("criteria", formatWorkbookRange(filter.advanced.criteria));
    }
    record.appendChild(data);
  }
  extensions.appendChild(record);
}
