import { isWorkbookCalendarFormat, workbookDateSerial, type WorkbookSession } from "@quirekit/workbook";
import type { GridClipboardPayload } from "../types";

const firstSharedDay = workbookDateSerial(1904, 1, 1, "1900");
const endOfCalendar = workbookDateSerial(9999, 12, 31, "1904") + 1;

/** @param cells - Captured inputs or cached results for a values-only paste.
 * @param source - Transfer in its original orientation, before tiling or transposition.
 * @param destination - Date system of the destination workbook.
 * @returns Calendar literals expressed in the destination system. Formulas recalculate there. */
export function translateClipboardDates(cells: GridClipboardPayload["cells"], source: GridClipboardPayload,
  destination: WorkbookSession["dateSystem"]): GridClipboardPayload["cells"] {
  const { dateSystem, formats } = source;
  if (!dateSystem || dateSystem === destination) return cells;
  if ((dateSystem !== "1900" && dateSystem !== "1904") || !Array.isArray(formats?.styles) || !Array.isArray(formats.indexes)) {
    throw new Error("复制的格式记录不完整。");
  }
  return cells.map((row, r) => row.map((cell, c) => {
    if (cell?.kind !== "value" || typeof cell.value !== "number") return cell;
    const index = formats.indexes[r]?.[c];
    const style = index === undefined ? undefined : formats.styles[index];
    if (!style) throw new Error("复制的格式记录不完整。");
    const code = style.numberFormat;
    if (!code || code === "General" || !isWorkbookCalendarFormat(code, cell.value)) return cell;

    // Both calendars must describe this day. Adding whole days keeps the local time independent of time zones.
    const serial = dateSystem === "1900" ? cell.value - firstSharedDay : cell.value;
    if (serial < 0 || serial >= endOfCalendar) throw new Error("复制的日期超出目标工作簿的日期范围，未粘贴。");
    return { ...cell, value: destination === "1900" ? serial + firstSharedDay : serial };
  }));
}
