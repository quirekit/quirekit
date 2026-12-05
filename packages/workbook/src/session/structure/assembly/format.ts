import { copyWorkbookCellFormat, workbookBorderSides } from "../../../presentation/format";
import type { WorkbookCellAppearance, WorkbookCellFormat } from "../../../presentation/types";

/** @param inherited - Original destination XLSX style. @param normal - Source workbook's normal style.
 * @param format - Replacement cell style. @returns Overrides that suppress unrelated inherited destination formatting. */
export function replaceWorkbookTableFormat(inherited: WorkbookCellAppearance | undefined, normal: WorkbookCellAppearance | undefined,
  format: WorkbookCellFormat | null): WorkbookCellFormat | null {
  if (!inherited) return format;
  const clearedBorders = inherited.borders && Object.fromEntries(workbookBorderSides.flatMap(side => inherited.borders?.[side] ? [[side, null]] : []));
  return copyWorkbookCellFormat({
    ...(inherited.fontFamily && normal?.fontFamily && { fontFamily: normal.fontFamily }),
    ...(inherited.fontSize && normal?.fontSize && { fontSize: normal.fontSize }),
    ...(inherited.bold && { bold: false }),
    ...(inherited.italic && { italic: false }),
    ...(inherited.underline && { underline: false }),
    ...(inherited.strike && { strike: false }),
    ...(inherited.color && { color: null }),
    ...(inherited.background && { background: null }),
    ...(inherited.horizontal && { horizontal: null }),
    ...(inherited.vertical && { vertical: "bottom" }),
    ...(inherited.indent && { indent: 0 }),
    ...(inherited.wrap && { wrap: false }),
    ...(inherited.shrinkToFit && { shrinkToFit: false }),
    ...(inherited.numberFormat && { numberFormat: "General" }),
    ...format,
    ...(clearedBorders && { borders: format?.borders === null ? null : { ...clearedBorders, ...format?.borders } })
  });
}
