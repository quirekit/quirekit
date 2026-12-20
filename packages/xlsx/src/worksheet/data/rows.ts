import { workbookRows } from "@quirekit/workbook";
import type { NativeNumericRow, NumericSpan } from "./types";
import { numericRow } from "./numeric";
import { SaxesParser } from "saxes";
import { isTrue, spreadNs } from "../../opc/xml";
import type { XlsxReadBudget } from "./budget";

const batchCharacters = 256 * 1024;
const maximumHeaderCharacters = 64 * 1024;

/** @param xml - Checked original worksheet XML.
 * @param budget - Workbook allowance remaining after earlier sheets.
 * @param compact - Whether the caller shares sealed inputs and supports indexed numeric writes.
 * @returns Native row batch boundaries, when no reader needs to revisit the entire sheetData tree. */
export function indexXlsxWorksheetRowBatches(xml: string, budget: XlsxReadBudget, compact = false) {
  const parser = new SaxesParser({ xmlns: true });
  let depth = 0;
  let rootName = "", dataName = "";
  let rootEnd = 0, dataOpen = 0, dataBegin = 0, dataEnd = 0;
  let batchStart = 0, insideData = false;
  let wholeSheet = false, inCell = false, populated = false;
  let cells = 0, formulas = 0;
  const batchEnds: number[] = [];
  const rows = new Map<number, NumericSpan>();
  const other = new Map<number, NumericSpan>();
  const values = new Map<number, NativeNumericRow>();
  let previous: NativeNumericRow | undefined, styleBytes = 0;
  let row = -1, start = -1, numeric = 0, explicit = false;
  /** Restores ordinary charging when a later dependency requires the complete DOM. */
  function fallback(): undefined {
    budget.check(cells, formulas);
    return undefined;
  }

  // Source offsets come from the XML parser. Rebuilding both opening tags preserves the row namespace context.
  parser.on("opentag", tag => {
    depth++;
    if (tag.local === "parsererror") wholeSheet = true;
    if (depth === 1) {
      if (tag.uri !== spreadNs || tag.local !== "worksheet") wholeSheet = true;
      rootName = tag.name;
      rootEnd = parser.position;
    } else if (depth === 2) {
      if (tag.local === "autoFilter" || tag.local === "tableParts"
        || tag.local === "sheetPr" && isTrue(tag.attributes.filterMode?.value)) wholeSheet = true;
      if (tag.local !== "sheetData") return;
      if (dataName || tag.uri !== spreadNs || tag.isSelfClosing) wholeSheet = true;
      dataName = tag.name;
      insideData = true;
      dataBegin = batchStart = parser.position;
      dataOpen = xml.lastIndexOf("<", dataBegin - 1);
      if (dataOpen < rootEnd || rootEnd + dataBegin - dataOpen > maximumHeaderCharacters) wholeSheet = true;
    } else if (insideData) {
      // Outline and shared formula readers require sibling records that can cross a batch boundary.
      if (depth === 3 && (tag.local !== "row" || tag.uri !== spreadNs || tag.attributes.outlineLevel
        || isTrue(tag.attributes.collapsed?.value))) wholeSheet = true;
      if (depth === 3 && compact && !wholeSheet) {
        const next = tag.attributes.r ? Number(tag.attributes.r.value) - 1 : row + 1;
        if (!Number.isSafeInteger(next) || next <= row || next >= workbookRows) compact = false;
        row = next;
        explicit = !!tag.attributes.r;
        start = tag.name === "row" ? xml.lastIndexOf("<", parser.position - 1) : -1;
      }
      // A cached result and its formula occupy one cell. Ignore dimensions and formatting-only records.
      if (depth === 4) {
        inCell = tag.local === "c";
        populated = false;
      } else if (depth === 5 && inCell && (tag.local === "f" || tag.local === "v" || tag.local === "is")) {
        if (!populated) cells++;
        populated = true;
        if (tag.local === "f") {
          formulas++;
          if (tag.attributes.t?.value === "shared") wholeSheet = true;
        }
      }
    }
  });
  parser.on("closetag", () => {
    if (insideData && depth === 3 && compact && !wholeSheet && start >= 0) {
      const packed = numericRow(xml, start, parser.position, row, previous);
      if (packed) {
        previous = packed;
        styleBytes += packed.styleBytes;
        numeric += packed.numbers.length;
        rows.set(row, { start, end: parser.position, count: packed.numbers.length });
        values.set(row, packed);
      } else if (explicit) other.set(row, { start, end: parser.position, count: 0 });
    }
    if (insideData && depth === 3 && parser.position - batchStart >= batchCharacters) {
      batchStart = parser.position;
      batchEnds.push(batchStart);
    } else if (insideData && depth === 2) {
      insideData = false;
      dataEnd = xml.lastIndexOf("<", parser.position - 1);
      if (batchStart < dataEnd) batchEnds.push(dataEnd);
    }
    depth--;
  });
  // Check between chunks so a dense worksheet can stop early. Only XML errors fall back to the default reader.
  for (let start = 0; start < xml.length; start += batchCharacters) {
    try { parser.write(xml.slice(start, start + batchCharacters)); }
    catch { return fallback(); }
    if (compact && !wholeSheet) budget.check(cells, formulas, numeric, styleBytes);
    else budget.check(cells, formulas);
  }
  try { parser.close(); }
  catch { return fallback(); }
  if (wholeSheet || batchEnds.length < 2) return fallback();
  const prefix = xml.slice(0, rootEnd) + xml.slice(dataOpen, dataBegin), suffix = `</${dataName}></${rootName}>`;
  const packed = compact && (numeric > 0 || budget.rowCalculation) ? { prefix, suffix, rows, other, styleBytes } : undefined;
  return { dataBegin, dataEnd, batchEnds, prefix, suffix, packed, values };
}
