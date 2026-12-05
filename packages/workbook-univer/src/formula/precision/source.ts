import { CellValueType, type ICellData } from "@univerjs/core";
import { sourceWorkbookCellAppearance, workbookColumns,
  type WorkbookAddress, type WorkbookAppearance, type WorkbookCalculationSource } from "@quirekit/workbook";
import { roundUniverDisplayedNumber } from "./format";

/** @param snapshot - Same revision as the native formula projection. @param appearance - Retained base styles.
 * @returns The effective numeric precision of cells in the projection. */
export function createUniverDisplayPrecision(snapshot: WorkbookCalculationSource, appearance: WorkbookAppearance | undefined) {
  const formats = new Map(snapshot.sheets.map(sheet => [sheet.id, new Map((sheet.formats ?? []).flatMap(({ row, column, format }) =>
    format.numberFormat === undefined ? [] : [[row * workbookColumns + column, format.numberFormat] as const]))]));
  /** @param value - Numeric value before calculation. @param address - Destination of the numeric value. @returns Its rounded precision. */
  return (value: number, address: WorkbookAddress) => roundUniverDisplayedNumber(value,
    formats.get(address.sheetId)?.get(address.row * workbookColumns + address.column)
      ?? sourceWorkbookCellAppearance(appearance, address)?.numberFormat);
}

/** @param cell - Native input as installed in the calculation projection. @param address - Authored location.
 * @param round - Display precision, if used. @returns Projected value without changing the authored import. */
export function applyUniverInputPrecision(cell: ICellData, address: WorkbookAddress,
  round: ReturnType<typeof createUniverDisplayPrecision> | undefined): ICellData {
  if (!round || cell.f || cell.t !== CellValueType.NUMBER || typeof cell.v !== "number") return cell;
  const value = round(cell.v, address);
  return value === cell.v ? cell : { ...cell, v: value };
}
