import { scalarRow } from "./scalar";
import type { Element } from "@xmldom/xmldom";
import { child, children, parseXlsxWorksheetXml, readXlsxXmlPartText } from "../../opc/xml";
import type { XlsxReadBudget } from "./budget";
import { indexXlsxWorksheetRowBatches } from "./rows";
import type { NativeNumericRow, NativeScalarRow, XlsxWorksheetSource } from "./types";

const batchedWorksheetBytes = 4 * 1024 * 1024;

/** @param bytes - Original worksheet XML bytes. @param name - Part name for diagnostics.
 * @param usesArrayMetadata - Whether the reader needs the whole sheet for derived array values.
 * @param budget - Shared allowance for all worksheet inputs.
 * @param shared - Whether the writer and caller share the sealed original cells.
 * @returns Worksheet metadata and, for large independent row data, a bounded native row reader. */
export function openXlsxWorksheetSource(bytes: Uint8Array | undefined, name: string, usesArrayMetadata: boolean, budget: XlsxReadBudget, shared = false): XlsxWorksheetSource {
  const xml = readXlsxXmlPartText(bytes, name);
  // Compact formulas can exhaust the remaining budget even below the row batching threshold.
  const large = bytes && bytes.length >= batchedWorksheetBytes;
  const sliced = (large || budget.needsPreflight(xml.length)) && indexXlsxWorksheetRowBatches(xml, budget, !!large && shared && !usesArrayMetadata);
  if (large && budget.rowCalculation && (!sliced || !sliced.packed)) throw new Error("该工作表无法按行分批读取。");
  if (!large || !sliced || usesArrayMetadata || (!sliced.packed && typeof globalThis.DOMParser !== "function")) {
    return { root: parseXlsxWorksheetXml(xml, name), budget };
  }
  const { dataBegin, dataEnd, batchEnds, prefix, suffix, packed, values } = sliced;
  const root = parseXlsxWorksheetXml(xml.slice(0, dataBegin) + xml.slice(dataEnd), name);

  /** @param start - First unhandled character. @param end - First following batch or packed row.
   * @returns Native nodes for metadata-bearing or non-numeric rows only. */
  function* regular(start: number, end: number): Iterable<Element> {
    if (end <= start || !xml.slice(start, end).trim()) return;
    const batch = parseXlsxWorksheetXml(prefix + xml.slice(start, end) + suffix, name);
    yield* children(child(batch, "sheetData")!, "row");
  }

  /** @returns Native rows in source order, keeping the original implicit row numbering. */
  function* readRows(): Iterable<Element | NativeNumericRow | NativeScalarRow> {
    // Scalar batches skip DOM allocation only after the same XML and address checks.
    const ordinary = budget.rowCalculation ? packed?.other.entries() : undefined;
    let pending = ordinary?.next();
    /** @param start - First unconsumed character. @param end - End of one gap between numeric spans.
     * @returns Compact scalar records interleaved with bounded DOM fragments for richer input. */
    function* mixed(start: number, end: number): Iterable<Element | NativeScalarRow> {
      while (pending && !pending.done && pending.value[1].end <= end) {
        const [row, span] = pending.value;
        const scalar = scalarRow(xml, row, span);
        if (scalar) {
          yield* regular(start, span.start);
          yield scalar;
          start = span.end;
        }
        pending = ordinary?.next();
      }
      yield* regular(start, end);
    }
    const spans = packed?.rows.entries();
    let next = spans?.next(), start = dataBegin;
    for (const end of batchEnds) {
      while (next && !next.done && next.value[1].end <= end) {
        const [row, span] = next.value;
        yield* mixed(start, span.start);
        yield values.get(row)!;
        start = span.end;
        next = spans?.next();
      }
      yield* mixed(start, end);
      start = end;
    }
  }
  return { root, readRows, budget, ...(packed && { numericIndex: packed }) };
}
