import type { Element } from "@xmldom/xmldom";
import type { WorkbookCachedFormulaResult, WorkbookSession } from "@quirekit/workbook";
import { child } from "../../opc/xml";
import { readXlsxDateSerial } from "../../value/date";
import { decodeXlsxText } from "../text";

/** @param cell - Native formula cell. @param strings - Source shared strings.
 * @param dateSystem - Source worksheet calendar when native date values are allowed. @returns Its typed cached value. */
export function readXlsxFormulaCache(cell: Element, strings: readonly { readonly value: string }[],
  dateSystem?: WorkbookSession["dateSystem"]): WorkbookCachedFormulaResult {
  const source = child(cell, "v");
  if (!source) return { status: "unavailable" };
  const value = source.textContent ?? "";
  const type = cell.getAttribute("t");
  if (type === "e") return /^#\S{1,40}$/u.test(value) ? { status: "error", code: value } : { status: "unavailable" };
  if (type === "b") return { status: "value", value: value === "1" || value === "true" };
  if (type === "str") return { status: "value", value: decodeXlsxText(value) };
  if (type === "s") {
    const text = /^\d+$/u.test(value) ? strings[Number(value)]?.value : undefined;
    return text === undefined ? { status: "unavailable" } : { status: "value", value: text };
  }
  if (type === "d" && dateSystem) {
    const serial = readXlsxDateSerial(value, dateSystem);
    return serial === undefined ? { status: "unavailable" } : { status: "value", value: serial };
  }
  if (!value.trim()) return { status: "unavailable" };
  const number = Number(value);
  return Number.isFinite(number) ? { status: "value", value: number } : { status: "unavailable" };
}
