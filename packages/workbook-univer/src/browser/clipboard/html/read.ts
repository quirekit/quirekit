import { workbookColumns, workbookTransactionCellLimit } from "@quirekit/workbook";
import { gridClipboardLimit } from "../payload";
import type { GridClipboardFields } from "../types";
import { clipboardEntry, omitted, preservesWhitespace } from "./content";

const invalid = "无法确定表格的行列位置，请复制一块连续的表格区域。";

/** @param node - Clipboard fragment or one of its wrappers. @param table - Selected table.
 * @returns Whether dropping the surrounding content would silently discard other visible text. */
function hasOtherText(node: Node, table: Element): boolean {
  if (node === table || node.nodeType === 1 && omitted(node as Element)) return false;
  if (node.nodeType === 3) return Boolean(node.nodeValue?.trim());
  for (const child of node.childNodes) if (hasOtherText(child, table)) return true;
  return false;
}

/** @param cell - Source cell. @param attribute - Dimension to inspect.
 * @param remaining - Number of rows left in the current group, including this row.
 * @returns The actual extent, without the browser's silent clamping of oversized spans. */
function span(cell: Element, attribute: "rowspan" | "colspan", remaining: number): number {
  const raw = cell.getAttribute(attribute)?.trim();
  if (!raw) return 1;
  if (!/^\d+$/u.test(raw)) throw new Error(invalid);
  const size = Number(raw);
  if (attribute === "rowspan" && size === 0) return remaining;
  if (!Number.isSafeInteger(size) || size < 1 || attribute === "rowspan" && size > remaining) throw new Error(invalid);
  return size;
}

/** @param table - One external table.
 * @returns Logical cells, keeping occupied positions under spans distinct from explicitly empty cells. */
function readRows(table: Element): (string | null)[][] {
  const rows = Array.from(table.querySelectorAll("tr"));
  if (!rows.length) throw new Error(invalid);
  if (rows.length > workbookTransactionCellLimit) throw new Error("请选择较小的区域粘贴。");
  const preserve = preservesWhitespace(table, false);
  const matrix = rows.map(() => [] as (string | null)[]);
  let width = 0, groupEnd = 0;
  for (const [index, row] of rows.entries()) {
    if (groupEnd === index) {
      while (groupEnd < rows.length && rows[groupEnd]!.parentElement === row.parentElement) groupEnd++;
    }
    const whitespace = preservesWhitespace(row, preservesWhitespace(row.parentElement!, preserve));
    const line = matrix[index]!;
    let column = 0;
    for (const cell of row.children) {
      if (cell.localName !== "td" && cell.localName !== "th" || omitted(cell)) continue;
      while (line[column] !== undefined) column++;
      const bottom = index + span(cell, "rowspan", groupEnd - index);
      const right = column + span(cell, "colspan", groupEnd - index);
      if (right > workbookColumns || right * rows.length > workbookTransactionCellLimit) throw new Error("请选择较小的区域粘贴。");
      // Reserve the rectangle first so the next row cannot shift left into a spanning header.
      for (let y = index; y < bottom; y++) {
        for (let x = column; x < right; x++) {
          if (matrix[y]![x] !== undefined) throw new Error(invalid);
          matrix[y]![x] = null;
        }
      }
      line[column] = clipboardEntry(cell, whitespace);
      width = Math.max(width, right);
      column = right;
    }
  }
  if (!width) throw new Error(invalid);
  const visible = matrix.filter((_, index) => !omitted(rows[index]!) && !omitted(rows[index]!.parentElement!));
  if (!visible.some(line => line.some(value => value !== null))) throw new Error("剪贴板没有可粘贴的单元格。");
  return visible;
}

/** @param owner - Document receiving the paste. @param html - Browser-provided clipboard fragment.
 * @returns A cell matrix for a single HTML table, or undefined for an ordinary text paste. */
export function readClipboardTable(owner: Document, html: string): GridClipboardFields | undefined {
  if (!/<table\b/iu.test(html)) return;
  if (html.length > gridClipboardLimit) throw new Error("剪贴板内容超过单次粘贴范围。");
  // Bound the input before DOM expansion. A span is checked again against the logical matrix below.
  let count = 0;
  for (const _ of html.matchAll(/<t[dh](?=[\s/>])/giu)) {
    if (++count > workbookTransactionCellLimit) throw new Error("请选择较小的区域粘贴。");
  }
  // Never attach clipboard markup to the application. Only scalar entries leave the inert template.
  const fragment = owner.createElement("template");
  fragment.innerHTML = html;
  const tables = fragment.content.querySelectorAll("table");
  if (!tables.length) return;
  if (tables.length !== 1) throw new Error("请一次只复制一张表格，并避开嵌套表格。");
  const table = tables[0]!;
  if (hasOtherText(fragment.content, table)) throw new Error("请只选择表格，去掉表格外的文字后再复制。");
  for (let element: Element | null = table; element; element = element.parentElement) {
    if (omitted(element)) throw new Error(invalid);
  }
  return readRows(table);
}
