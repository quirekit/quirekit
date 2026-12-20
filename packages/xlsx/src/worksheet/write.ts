import { compare, ordered } from "./data/order";
import type { Document } from "@xmldom/xmldom";
import { formatWorkbookColumn, hasWorkbookExternalReference, sameWorkbookCell, workbookColumns, type WorkbookAddress, type WorkbookCell, type WorkbookFormulaSpill,
  type WorkbookImageCell, type WorkbookSheet } from "@quirekit/workbook";
import { child, rootOf, spreadNs } from "../opc/xml";
import type { XlsxWriteOptions } from "../types";
import { writeCell } from "./cells";
import { readXlsxFormulaCache } from "./formula/cache";
import { appendOrdered, indexCells, indexRows } from "./positions";

/**
 * @param previous - Checkpoint loaded from this part.
 * @param current - Authored inputs at the written revision.
 * @param supportsExternal - Validates references to the archive's retained source directory.
 * @returns Sparse row patches and whether any original forecast can need cache protection.
 */
export function sheetChanges(previous: WorkbookSheet | undefined, current: WorkbookSheet,
  supportsExternal?: (formula: string) => boolean) {
  const rows = new Map<number, Map<number, WorkbookCell | null>>();
  let hasForecast = false;
  const before = ordered(previous?.cells ?? []), after = ordered(current.cells);
  let left = 0, right = 0;
  // Merge both ordered streams once. Only actual writes, clears and formula refreshes need an entry.
  while (left < before.length || right < after.length) {
    const prior = before[left], next = after[right];
    const order = !prior ? 1 : !next ? -1 : compare(prior, next);
    if (order <= 0) left++;
    if (order >= 0) right++;
    const { row, column } = order < 0 ? prior! : next!;
    const input = order < 0 ? null : next!.input;
    if (input?.kind === "formula" && hasWorkbookExternalReference(input.formula)
      && !supportsExternal?.(input.formula)) {
      throw new Error(`${current.name}!${formatWorkbookColumn(column)}${row + 1} 公式中的外部引用缺少原生来源工作簿或工作表。`);
    }
    if (!order && (input?.kind === "value" || input?.kind === "error") && sameWorkbookCell(input, prior!.input)) continue;
    if (!order && input?.kind === "formula" && /FORECAST\.ETS/iu.test(input.formula)) hasForecast = true;
    const target = rows.get(row) ?? new Map<number, WorkbookCell | null>();
    target.set(column, input);
    rows.set(row, target);
  }
  return { rows, hasForecast };
}

/**
 * Updates only cell payloads in the touched part. Reuses row and cell elements with their source attributes.
 * @param document - Worksheet XML.
 * @param sheetId - Stable workbook identity for calculation reads.
 * @param changes - Sparse rows to write.
 * @param options - Cache access.
 * @param formats - Derived style indices by cell, including blank cells.
 * @param imageIndex - Native value metadata lookup for embedded image cells.
 * @param arrayAt - Authoritative dynamic array ownership of the published cell.
 * @param preserved - Unchanged forecast expressions and their verified dependents with no local result.
 */
export function writeWorksheet(
  document: Document, sheetId: string, changes: ReadonlyMap<number, ReadonlyMap<number, WorkbookCell | null>>, options: XlsxWriteOptions,
  formats: ReadonlyMap<number, ReadonlyMap<number, number>>, imageIndex?: (input: WorkbookImageCell) => number,
  arrayAt?: (address: WorkbookAddress) => WorkbookFormulaSpill | undefined, preserved?: ReadonlySet<number>
): void {
  const root = rootOf(document, spreadNs, "worksheet");
  const data = child(root, "sheetData");
  if (!data) throw new Error("XLSX 工作表缺少单元格数据。");
  const rowNodes = indexRows(data);
  for (const row of new Set([...changes.keys(), ...formats.keys()])) {
    const cells = changes.get(row);
    const styles = formats.get(row);
    const node = rowNodes.get(row) ?? document.createElementNS(spreadNs, "row");
    node.setAttribute("r", String(row + 1));
    rowNodes.set(row, node);
    const cellNodes = indexCells(node);
    // Numeric is the SpreadsheetML default. Reclaim redundant attributes in rows already
    // being rewritten so refreshed formula caches need less space on the next open.
    if (cells?.size) for (const existing of cellNodes.values()) {
      if (existing.getAttribute("t") === "n") existing.removeAttribute("t");
    }
    for (const column of new Set([...(cells?.keys() ?? []), ...(styles?.keys() ?? [])])) {
      const prior = cellNodes.get(column);
      const input = cells?.get(column);
      const style = styles?.get(column);
      const address = { sheetId, row, column };
      const array = arrayAt?.(address)?.range;
      if (input === null && style === undefined && !prior && !array) continue;
      const element = prior ?? document.createElementNS(spreadNs, "c");
      element.setAttribute("r", formatWorkbookColumn(column) + (row + 1));
      if (input !== undefined) {
        let result = input?.kind === "formula" || array ? options.result?.(address) : undefined;
        if (prior && preserved?.has(row * workbookColumns + column)) {
          const saved = readXlsxFormulaCache(prior, []);
          if (saved.status !== "unavailable") result = saved;
        }
        writeCell(document, element, input, result, input?.kind === "image" ? imageIndex?.(input) : undefined, array);
      }
      if (style !== undefined) element.setAttribute("s", String(style));
      cellNodes.set(column, element);
    }
    appendOrdered(node, cellNodes);
  }
  appendOrdered(data, rowNodes);
  const dimension = child(root, "dimension");
  if (dimension) root.removeChild(dimension); // Optional when the previous stored bounds are stale.
}
