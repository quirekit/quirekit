import { parseWorkbookColumn, workbookColumns, workbookRows } from "@quirekit/workbook";
import { parseIndex } from "../../opc/xml";
import { localStyleIndex } from "../../styles/reference";
import { decodeXlsxText } from "../../worksheet/text";
import type { Member } from "../archive/types";
import type { XlsxSheetView, XlsxView, XlsxViewOptions } from "../types";
import { createBlocks } from "./blocks";
import { sheetFormats } from "./formats";
import { sharedStrings } from "./strings";
import { values } from "./values";
import { isRun, scanXml } from "./xml";

const invalid = "工作表中的行列位置或内容无效。";

/** @param file - Original browser file. @param sheetId - Native worksheet ID. @param sheet - Resolved XML member.
 * @param strings - Optional shared string table. @param formats - Owned number formats in native order.
 * @param calendar - Source workbook epoch. @param options - Per-task resource controls.
 * @returns Indexed sheet with column aggregates after the entire stream validates. */
export async function scanSheet(file: Blob, sheetId: string, sheet: Member, strings: Member | undefined,
  formats: (string | undefined)[], calendar: XlsxView["dateSystem"], options: XlsxViewOptions): Promise<Omit<XlsxSheetView, "exceedsEditBudget" | "compactCandidate" | "rowCalculationCandidate">> {
  const memory = Math.min(256 * 1024 * 1024, options.memoryBytes ?? Infinity);
  if (!Number.isSafeInteger(memory) || memory <= 0) throw new Error("内存预算无效。");
  const used: (string | undefined)[] = [];
  const blocks = createBlocks(sheetId, used, memory);
  const styles = sheetFormats(formats, used, blocks.reserve);
  const table = sharedStrings(blocks, strings);
  const decode = values(blocks, calendar, table.reference);
  const total = sheet.length + (strings?.length ?? 0);
  let bytes = 0, last = 0, preview = false, tried = false, rows = 0, formulas = 0;
  /** @param count - Expanded bytes consumed since the previous chunk. @param part - Active stream. */
  function progress(count: number, part: "worksheet" | "sharedStrings" = "worksheet"): void {
    bytes += count;
    if (!options.progress) return;
    const range = blocks.range;
    const first = !preview && range && (rows >= 48 || bytes === total);
    if ((!first || tried) && bytes - last < Math.max(262144, total / 200) && bytes !== total) return;
    last = bytes;
    // A header may reference the very end of the table. Retry only at normal progress intervals.
    const page = first ? blocks.preview({ ...range, endRow: Math.min(range.startRow + 47, range.endRow),
      endColumn: Math.min(range.startColumn + 15, range.endColumn) }) : undefined;
    if (first) tried = true;
    if (page) preview = true;
    options.progress({ bytes, total, part, rows, cells: blocks.cells, range, ...(page && { preview: page }) });
  }

  let run = "", literal = "", reading = false;
  /** @param text - Text or CDATA of the current rich-text run. */
  function addText(text: string): void {
    if (reading) run += text;
    if (run.length + literal.length > 262144) throw new Error("XLSX 单元格文本过长。");
  }
  /** Finishes one text element, decoding escapes before joining adjacent runs. */
  function finishRun(): void { literal += decodeXlsxText(run); reading = false; run = ""; }

  let metadataErrors = 0, metadata = false;
  let row = -1, column = -1, style = 0, rowStyle: number | undefined, type = "", formula = false, hasValue = false, inside = false, found = false;
  const columnStyles = new Uint16Array(workbookColumns);
  // Ignore producer dimension hints. Ordered coordinates allow binary searches without a rectangular allocation.
  await table.scan(file, options.signal, count => progress(count, "sharedStrings"), () => scanXml(file, sheet, "worksheet", options.signal, progress, (tag, stack) => {
    const depth = stack.length, name = stack[depth - 1], attrs = tag.attributes;
    if (depth === 3 && stack[1] === "cols" && name === "col" && attrs.style) {
      const start = Number(attrs.min?.value) - 1, end = Number(attrs.max?.value), index = parseIndex(attrs.style.value) ?? -1;
      if (![start, end, index].every(Number.isInteger) || start < 0 || end <= start || end > workbookColumns || index < 0 || index > 65535) throw new Error(invalid);
      columnStyles.fill(index, start, end);
    }
    if (stack[1] !== "sheetData") return;
    if (depth === 2) {
      if (found) throw new Error(invalid);
      found = true;
    } else if (depth === 3) {
      const next = attrs.r ? Number(attrs.r.value) - 1 : row + 1;
      if (name !== "row" || !Number.isInteger(next) || next <= row || next >= workbookRows) throw new Error(invalid);
      rows++; row = next; column = -1;
      rowStyle = localStyleIndex(attrs.customFormat?.value, attrs.s ? parseIndex(attrs.s.value) ?? -1 : undefined);
    } else if (depth === 4 && name === "c") {
      const address = attrs.r?.value;
      const match = address && /^([A-Z]{1,3})(\d{1,7})$/iu.exec(address);
      if (address !== undefined && (!match || Number(match[2]) !== row + 1)) throw new Error(invalid);
      const next = match ? parseWorkbookColumn(match[1]!) : column + 1;
      if (next <= column || next >= workbookColumns) throw new Error(invalid);
      column = next;
      const index = attrs.s ? parseIndex(attrs.s.value) ?? -1 : rowStyle ?? columnStyles[column]!;
      type = attrs.t?.value ?? "";
      style = styles.slot(index, type === "d");
      metadata = attrs.vm !== undefined;
      formula = hasValue = false; literal = run = "";
    } else if (stack[3] === "c") {
      if (depth === 5 && name === "f") {
        if (formula) throw new Error(invalid);
        formulas++; formula = true;
      } else if (depth === 5 && (name === "v" || name === "is")) {
        if (hasValue || (name === "is") !== (type === "inlineStr")) throw new Error(invalid);
        hasValue = true; inside = name === "v";
      } else if (stack[4] === "is" && isRun(stack, 5)) reading = true;
      else if (inside || reading) throw new Error(invalid);
    }
  }, stack => {
    if (stack[1] !== "sheetData" || stack[3] !== "c") return;
    if (stack.length === 4) {
      if (metadata && type === "e" && hasValue) metadataErrors++;
      decode.cell(row, column, style, type, formula, hasValue ? literal : undefined);
    } else if (stack.length === 5 && stack[4] === "v") inside = false;
    else if (stack[4] === "is" && isRun(stack, 5)) finishRun();
  }, text => {
    if (inside) literal += text;
    addText(text);
  }));
  styles.finish();
  if (!found) throw new Error(invalid);
  return { cells: blocks.cells, rows, formulas, metadataErrors, indexedBytes: blocks.indexedBytes,
    range: blocks.range, read: blocks.read, summary: blocks.summary, groupSummary: blocks.groupSummary };
}
