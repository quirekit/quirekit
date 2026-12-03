import type { Element } from "@xmldom/xmldom";
import { child, children, parseWorksheetPart, parseXlsxWorksheetXml, readXlsxXmlPartText } from "../../opc/xml";
import { indexXlsxWorksheetRowBatches } from "./rows";
import type { XlsxWorksheetSource } from "./types";

const batchedWorksheetBytes = 4 * 1024 * 1024;

/** @param bytes - Original worksheet XML bytes. @param name - Part name for diagnostics.
 * @param usesArrayMetadata - Whether the reader needs the whole sheet for derived array values.
 * @returns Worksheet metadata and, for large independent row data, a bounded native row reader. */
export function openXlsxWorksheetSource(bytes: Uint8Array | undefined, name: string, usesArrayMetadata: boolean): XlsxWorksheetSource {
  if (!bytes || bytes.length < batchedWorksheetBytes || usesArrayMetadata || typeof globalThis.DOMParser !== "function") {
    return { root: parseWorksheetPart(bytes, name) };
  }
  const xml = readXlsxXmlPartText(bytes, name);
  const sliced = indexXlsxWorksheetRowBatches(xml);
  if (!sliced) return { root: parseXlsxWorksheetXml(xml, name) };
  const { dataBegin, dataEnd, batchEnds, prefix, suffix } = sliced;
  const root = parseXlsxWorksheetXml(xml.slice(0, dataBegin) + xml.slice(dataEnd), name);

  /** @returns Rows in native order. Each batch's detached document can be collected before parsing later batches. */
  function* readRows(): Iterable<Element> {
    let start = dataBegin;
    for (const end of batchEnds) {
      const batch = parseXlsxWorksheetXml(prefix + xml.slice(start, end) + suffix, name);
      yield* children(child(batch, "sheetData")!, "row");
      start = end;
    }
  }
  return { root, readRows };
}
