import { indexWorkbookRanges } from "../../../model/range-index";
import type { WorkbookAddress } from "../../../model/types";
import { resolveWorkbookCellFormat, sourceWorkbookStyleId } from "../../format";
import type { WorkbookAppearance, WorkbookCellAppearance, WorkbookSheetAppearance } from "../../types";
import { workbookTableCellStyle } from "./regions";
import type { WorkbookSourceTable } from "./types";

const indices = new WeakMap<readonly WorkbookSourceTable[], ReturnType<typeof indexWorkbookRanges<WorkbookSourceTable>>>();
const directStyles = new WeakMap<WorkbookAppearance, Map<number, WorkbookCellAppearance>>();

/** @param sheet - Imported sheet appearance. @param address - Exact cell coordinates.
 * @returns Its retained table, when covered. */
export function workbookSourceTableAt(sheet: WorkbookSheetAppearance | undefined, { sheetId, row, column }: WorkbookAddress): WorkbookSourceTable | undefined {
  const tables = sheet?.tables;
  if (!tables?.length) return;
  let scan = indices.get(tables);
  if (!scan) {
    scan = indexWorkbookRanges([...tables].sort((a, b) => a.range.startRow - b.range.startRow || a.range.startColumn - b.range.startColumn), table => table.range);
    indices.set(tables, scan);
  }
  let found: WorkbookSourceTable | undefined;
  scan({ sheetId, startRow: row, endRow: row, startColumn: column, endColumn: column }, table => {
    found = table;
    return true;
  });
  return found;
}

/** @param source - Workbook's source styles. @param index - Chosen authored style. @param basis - Its resolved fields.
 * @returns Independent formatting, excluding the Normal font inherited by undecorated cells. */
function tableDirectStyle(source: WorkbookAppearance, index: number, basis: WorkbookCellAppearance | undefined): WorkbookCellAppearance {
  const styles = directStyles.get(source) ?? new Map<number, WorkbookCellAppearance>();
  if (!directStyles.has(source)) directStyles.set(source, styles);
  let style = styles.get(index);
  if (!style) {
    const { borders: _, ...fields } = basis ?? {};
    style = Object.fromEntries(Object.entries(fields).filter(([key, value]) =>
      value !== undefined && value !== source.normal?.[key as keyof WorkbookCellAppearance]));
    styles.set(index, style);
  }
  return style;
}

/** @param source - Retained workbook presentation. @param address - Absolute cell position.
 * @returns Source style including any native structured table decoration and direct formats. */
export function sourceWorkbookCellAppearance(source: WorkbookAppearance | undefined, address: WorkbookAddress): WorkbookCellAppearance | undefined {
  if (!source) return;
  const id = sourceWorkbookStyleId(source, address);
  const basis = source.styles[id] ?? source.normal;
  const table = workbookSourceTableAt(source.sheets.get(address.sheetId), address);
  const format = table && workbookTableCellStyle(table, address.row, address.column);
  if (!format) return basis;
  const derived = resolveWorkbookCellFormat(basis, format);
  const direct = tableDirectStyle(source, id, basis);
  return { ...derived, ...direct, ...(basis?.borders && { borders: { ...derived.borders, ...basis.borders } }) };
}
