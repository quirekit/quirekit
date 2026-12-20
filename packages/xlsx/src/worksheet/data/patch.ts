import { scalarRow, writeScalarRow } from "./scalar";
import { XMLSerializer } from "@xmldom/xmldom";
import { strToU8 } from "fflate";
import type { WorkbookCell } from "@quirekit/workbook";
import { child, parsePart, readXlsxXmlPartText, rootOf, spreadNs } from "../../opc/xml";
import type { XlsxWriteOptions } from "../../types";
import { indexCells } from "../positions";
import { writeWorksheet } from "../write";
import type { NumericIndex, NumericSpan } from "./types";

/** @param text - The same immutable XML used to verify the fully addressed numeric row.
 * @param span - Source row with exactly one v element per column, in order from column A.
 * @param inputs - Changed cells on that row.
 * @returns Original row markup with only the changed numeric literals replaced, or undefined for ordinary writing. */
function writeNumbers(text: string, span: NumericSpan, inputs: ReadonlyMap<number, WorkbookCell | null>): string | undefined {
  let next = span.start, start = span.start, result = "";
  // Keep style references and untouched decimal lexemes, including cells in the same edited row.
  for (let column = 0; column < span.count; column++) {
    const tag = text.indexOf("<v>", next);
    if (tag < 0 || tag >= span.end) return;
    const end = text.indexOf("</v>", tag + 3);
    if (end < 0 || end >= span.end) return;
    next = end + 4;
    if (!inputs.has(column)) continue;
    const input = inputs.get(column);
    if (input?.kind !== "value" || typeof input.value !== "number" || !Number.isFinite(input.value)) return;
    result += text.slice(start, tag + 3) + String(input.value);
    start = end;
  }
  return result + text.slice(start, span.end);
}

/** @param part - Unmodified worksheet bytes from the retained original. @param path - Original package path.
 * @param index - Verified row offsets in that same original. @param sheetId - Session worksheet identity.
 * @param changes - Sparse replacements. @param options - Authoritative result source.
 * @param rowCalculation - Workbook has passed the independent scalar formula checks.
 * @param preserved - Unchanged forecast caches verified against the entire sheet before splitting rows.
 * @returns Worksheet with only affected rows serialized, or undefined for a structural change. */
export function patchNumericRows(part: Uint8Array, path: string, index: NumericIndex, sheetId: string,
  changes: ReadonlyMap<number, ReadonlyMap<number, WorkbookCell | null>>, options: XlsxWriteOptions, rowCalculation = false,
  preserved?: ReadonlySet<number>): Uint8Array | undefined {
  if (!changes.size) return part;
  const rows = [...changes].sort(([a], [b]) => a - b);
  for (const [row, inputs] of rows) {
    const span = index.rows.get(row) ?? index.other.get(row);
    if (!span) return;
    for (const [column, input] of inputs) {
      if (!Number.isSafeInteger(column) || column < 0 || input?.kind === "image" || (span.count && column >= span.count)) return;
    }
  }
  // Keep the original declaration, namespace bindings, untouched rows, drawings and worksheet metadata.
  // For non-numeric changes, parse one row at a time in its inherited namespace context.
  const text = readXlsxXmlPartText(part, path), chunks: string[] = [];
  const serializer = new XMLSerializer();
  let start = 0;
  for (const [row, inputs] of rows) {
    const span = (index.rows.get(row) ?? index.other.get(row))!;
    const simple = !span.count && rowCalculation ? scalarRow(text, row, span) : undefined;
    const replacement = span.count ? writeNumbers(text, span, inputs) : simple && writeScalarRow(simple, sheetId, inputs, options);
    if (replacement) {
      chunks.push(text.slice(start, span.start), replacement);
      start = span.end;
      continue;
    }
    const xml = index.prefix + text.slice(span.start, span.end) + index.suffix;
    const document = parsePart(strToU8(xml), path);
    const data = child(rootOf(document, spreadNs, "worksheet"), "sheetData")!;
    if (!span.count) {
      const cells = indexCells(child(data, "row")!);
      for (const column of inputs.keys()) if (!cells.has(column)) return;
    }
    writeWorksheet(document, sheetId, new Map([[row, inputs]]), options, new Map(), undefined, undefined, preserved);
    const updated = child(data, "row")!;
    if (Number(updated.getAttribute("r")) !== row + 1) return;
    chunks.push(text.slice(start, span.start), serializer.serializeToString(updated));
    start = span.end;
  }
  chunks.push(text.slice(start));
  return strToU8(chunks.join(""));
}
