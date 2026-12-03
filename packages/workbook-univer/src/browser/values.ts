import { CellValueType, type ICellData } from "@univerjs/core";
import type { WorkbookCell, WorkbookCellResult, WorkbookTextStyle } from "@quirekit/workbook";
import { toUniverCell } from "../cells";
import { toUniverResultData } from "../formula/result-cache";
import { fromGridText, toGridText } from "./presentation/text/cell";

/**
 * @param input - Canonical cell source, or null to clear.
 * @param result - Value computed by the workbook session.
 * @param font - Effective cell font for a rich-text buffer.
 * @returns Grid cell with formula editor source and the committed cached value.
 */
export function toGridCell(input: WorkbookCell | null, result?: WorkbookCellResult, font?: WorkbookTextStyle): ICellData | null {
  if (input?.kind === "image") return { f: null, v: null, t: null, p: null };
  if (input?.kind === "value" && typeof input.value === "string") {
    // Univer prefixes FORCE_STRING in the in-cell editor. Stored grid text is already typed and needs no entry marker.
    return { f: null, v: input.value, t: CellValueType.STRING, p: input.textRuns?.length ? toGridText({ ...input, value: input.value }, font ?? {}) : null };
  }
  const data = toUniverCell(input);
  if (data) {
    data.p = null;
    if (input?.kind === "formula" && result) Object.assign(data, toUniverResultData(result));
  }
  return data;
}

/** @param result - Published dynamic array value. @returns A visual value without an authored expression. */
export function toGridArrayValue(result: WorkbookCellResult): ICellData {
  if (result.status === "error") return { f: null, v: result.code, t: CellValueType.STRING, p: null };
  if (result.status === "value" && result.value !== null) return toGridCell({ kind: "value", value: result.value }, result)!;
  return { f: null, v: null, t: null, p: null };
}

/**
 * @param cell - The actual value from Univer's native in-cell edit.
 * @returns Canonical cell input without grid styles or cached values.
 */
export function fromGridCell(cell: ICellData | null | undefined): WorkbookCell | null {
  if (cell?.f) return { kind: "formula", formula: cell.f };
  if (cell?.p?.body) return fromGridText(cell.p.body, {});
  if (cell?.t === CellValueType.BOOLEAN) return { kind: "value", value: cell.v === true || cell.v === 1 || cell.v === "1" };
  const value = cell?.v;
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return { kind: "value", value };
  return null;
}
