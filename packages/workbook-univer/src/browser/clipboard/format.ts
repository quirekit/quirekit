import { DEFAULT_STYLES } from "@univerjs/core";
import type { WorkbookCell, WorkbookCellAppearance, WorkbookCellFormat, WorkbookSession } from "@quirekit/workbook";
import { clipboardColumn } from "./placement/visibility";
import type { GridClipboardDestination, GridClipboardFormats } from "./types";

/** @param style - Resolved authored appearance. @param normal - Imported workbook default used by the canvas.
 * @returns A transferable style that also clears visible destination properties absent in the source. */
export function clipboardCellFormat(style: WorkbookCellAppearance, normal?: WorkbookCellAppearance): WorkbookCellFormat {
  const { borders } = style;
  return {
    fontFamily: style.fontFamily ?? normal?.fontFamily ?? DEFAULT_STYLES.ff,
    fontSize: style.fontSize ?? normal?.fontSize ?? DEFAULT_STYLES.fs,
    bold: style.bold ?? false,
    italic: style.italic ?? false,
    underline: style.underline ?? false,
    strike: style.strike ?? false,
    color: style.color ?? null,
    background: style.background ?? null,
    horizontal: style.horizontal ?? null,
    vertical: style.vertical ?? "bottom",
    wrap: style.wrap ?? false,
    borders: borders ? { top: borders.top ?? null, left: borders.left ?? null, right: borders.right ?? null, bottom: borders.bottom ?? null } : null,
    numberFormat: style.numberFormat ?? "General",
    shrinkToFit: style.shrinkToFit ?? false,
    indent: style.indent ?? 0
  };
}

/** @returns A value-based palette for one captured or planned clipboard delivery. */
export function createClipboardPalette() {
  const styles: WorkbookCellFormat[] = [];
  const indexes = new Map<string, number>();
  return {
    styles,
    /** @param format - Canonical per-cell fields. @returns Reusable numeric index in this palette. */
    add(format: WorkbookCellFormat): number {
      const key = JSON.stringify(format);
      const known = indexes.get(key);
      if (known !== undefined) return known;
      const index = styles.length;
      styles.push(format);
      indexes.set(key, index);
      return index;
    }
  };
}

/** @param source - Source palette. @param indexes - Style indexes placed in target order.
 * @param target - Physical destination. @param workbook - Current formatting authority.
 * @param numberOnly - Transfer only display codes. @param normal - Default canvas style.
 * @returns Patches for cells whose visible formatting will change. */
export function planClipboardFormats(source: GridClipboardFormats, indexes: readonly (readonly (number | null)[])[],
  target: GridClipboardDestination, workbook: WorkbookSession, numberOnly: boolean, normal?: WorkbookCellAppearance) {
  const { range, rows } = target;
  const palette = createClipboardPalette();
  const styles = numberOnly ? source.styles : source.styles.map(style => style && typeof style === "object"
    && (style.shrinkToFit === undefined || style.indent === undefined)
    ? { ...style, shrinkToFit: style.shrinkToFit ?? false, indent: style.indent ?? 0 } : style);
  const signatures = numberOnly ? [] : styles.map(style => JSON.stringify(style));
  const transferred = indexes.map((line, index) => line.map((style, offset) => {
    const copied = style === null ? undefined : styles[style];
    if (!copied || typeof copied !== "object") throw new Error("复制的格式记录不完整。");
    const current = workbook.readFormat({ sheetId: range.sheetId, row: rows[index]!, column: clipboardColumn(target, offset) });
    if (numberOnly) {
      const numberFormat = copied.numberFormat ?? "General";
      return numberFormat === (current.numberFormat ?? "General") ? null : palette.add({ numberFormat });
    }
    return signatures[style!] === JSON.stringify(clipboardCellFormat(current, normal)) ? null : palette.add(copied);
  }));
  return palette.styles.length ? { styles: palette.styles, indexes: transferred } : undefined;
}

/** @param cells - External text entries after applying transpose, repetition and row mapping.
 * @param target - Physical destination. @param workbook - Authority for existing alignment choices.
 * @returns The minimal wrap patch for manual line breaks in cells without an explicit wrapping policy. */
export function planClipboardLineBreaks(cells: readonly (readonly (WorkbookCell | null)[])[], target: GridClipboardDestination,
  workbook: WorkbookSession) {
  let indexes: (number | null)[][] | undefined;
  for (const [row, entries] of cells.entries()) {
    for (const [column, cell] of entries.entries()) {
      if (cell?.kind !== "value" || typeof cell.value !== "string" || !/[\r\n]/u.test(cell.value)) continue;
      const current = workbook.readFormat({ sheetId: target.range.sheetId, row: target.rows[row]!, column: clipboardColumn(target, column) });
      if (current.wrap !== undefined || current.shrinkToFit || current.horizontal === "fill") continue;
      indexes ??= cells.map(line => Array<number | null>(line.length).fill(null));
      indexes[row]![column] = 0;
    }
  }
  return indexes && { styles: [{ wrap: true }], indexes };
}
