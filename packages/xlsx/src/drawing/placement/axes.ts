import { defaultWorkbookDimensions, workbookColumnPixels, workbookColumns, workbookRows,
  type WorkbookDrawingPoint, type WorkbookSheetAppearance } from "@quirekit/workbook";
import type { Element } from "@xmldom/xmldom";
import { child, children, readIndex } from "../../opc/xml";
import { readRowAppearance, readSheetAppearance } from "../../worksheet/appearance";
import { emuPerCssPixel } from "../namespaces";
import type { XlsxDrawingLayout } from "./types";

/** Default reference width for digit-based XLSX dimensions when the file has no usable measurement. */
export const defaultXlsxDrawingDigitWidth = 7;

/** Prefix geometry for a native worksheet axis, including hidden cells. */
interface NativeDrawingAxis {
  /** @param index - Boundary index. @returns Its unscaled absolute position in EMUs. */
  offset(index: number): number;
  /** @param position - Native absolute coordinate. @returns A cell index and relative CSS-pixel offset. */
  marker(position: number): readonly [index: number, offset: number];
}

/** @param count - Length of the physical axis. @param offset - Absolute leading edge of a cell.
 * @returns A bidirectional coordinate projection. */
function nativeAxis(count: number, offset: NativeDrawingAxis["offset"]): NativeDrawingAxis {
  return { offset, marker(position) {
    let low = 0, high = count;
    while (low + 1 < high) {
      const next = (low + high) >>> 1;
      if (offset(next) <= position) low = next;
      else high = next;
    }
    return [low, (position - offset(low)) / emuPerCssPixel];
  } };
}

/** @param appearance - Saved default and sparse row dimensions. @returns Lookup without expanding the entire row axis. */
function rowAxis(appearance: WorkbookSheetAppearance): NativeDrawingAxis {
  const base = Math.round((appearance.defaultRowHeight ?? defaultWorkbookDimensions.row * 4 / 3) * emuPerCssPixel);
  const corrections = [...appearance.rows.entries()].sort(([left], [right]) => left - right);
  const delta = [0];
  for (const [, row] of corrections) {
    const size = row.hidden ? 0 : row.size === undefined ? base : Math.round(row.size * emuPerCssPixel);
    delta.push(delta.at(-1)! + size - base);
  }
  return nativeAxis(workbookRows, index => {
    let low = 0, high = corrections.length;
    while (low < high) {
      const middle = (low + high) >>> 1;
      if (corrections[middle]![0] < index) low = middle + 1;
      else high = middle;
    }
    return index * base + delta[low]!;
  });
}

/** @param appearance - Saved column size and visibility. @param digitWidth - Normal digit width in CSS pixels.
 * @returns Contiguous prefix values in EMUs. */
function columnAxis(appearance: WorkbookSheetAppearance, digitWidth: number): NativeDrawingAxis {
  const width = appearance.defaultColumnWidth;
  // Native files without an explicit default use the traditional Excel column width with padding.
  const standard = width === undefined ? Math.round(8.43 * digitWidth) + 5 : workbookColumnPixels(width, digitWidth);
  const edges = new Float64Array(workbookColumns + 1);
  edges.fill(standard * emuPerCssPixel, 1);
  // As in the grid, the first matching source range owns the width for overlapping records.
  for (let index = appearance.columns.length - 1; index >= 0; index--) {
    const { first, last, size, hidden } = appearance.columns[index]!;
    edges.fill(hidden ? 0 : (size === undefined ? standard : workbookColumnPixels(size, digitWidth)) * emuPerCssPixel, first + 1, last + 2);
  }
  for (let index = 1; index < edges.length; index++) edges[index] = edges[index]! + edges[index - 1]!;
  return nativeAxis(workbookColumns, index => edges[index]!);
}

/** @param appearance - Layout saved in the worksheet. @returns Lazily resolved physical geometry for the selected font metric. */
export function createXlsxDrawingLayout(appearance: WorkbookSheetAppearance): XlsxDrawingLayout {
  let rows: NativeDrawingAxis | undefined;
  const widths = new Map<number, NativeDrawingAxis>();
  return (requested = defaultXlsxDrawingDigitWidth) => {
    const digitWidth = Number.isInteger(requested) && requested >= 1 && requested <= 256 ? requested : defaultXlsxDrawingDigitWidth;
    const row = rows ??= rowAxis(appearance);
    let column = widths.get(digitWidth);
    if (!column) {
      column = columnAxis(appearance, digitWidth);
      // A native import probes a few metrics. Bound retained axes for a sheet with mixed producers.
      if (widths.size >= 8) widths.delete(widths.keys().next().value!);
      widths.set(digitWidth, column);
    }
    const col = column;
    /** @param x - Native x position. @param y - Native y position. @returns A pair of cell offsets. */
    function marker(x: number, y: number): WorkbookDrawingPoint {
      const [column, localX] = col.marker(x), [rowIndex, localY] = row.marker(y);
      return { row: rowIndex, column, x: localX, y: localY };
    }
    return {
      bounds({ from, to }) {
        const x = col.offset(from.column) + Math.round(from.x * emuPerCssPixel);
        const y = row.offset(from.row) + Math.round(from.y * emuPerCssPixel);
        return { x, y, width: col.offset(to.column) + Math.round(to.x * emuPerCssPixel) - x,
          height: row.offset(to.row) + Math.round(to.y * emuPerCssPixel) - y };
      },
      anchor(sheetId, { x, y, width, height }) { return { sheetId, from: marker(x, y), to: marker(x + width, y + height) }; }
    };
  };
}

/** @param worksheet - Final worksheet with dimensions, outline and filter visibility already written.
 * @param sheetId - Worksheet identity. @returns Native coordinate projection for the saved XML. */
export function readXlsxDrawingLayout(worksheet: Element, sheetId: string): XlsxDrawingLayout {
  const rows = new Map<number, NonNullable<ReturnType<typeof readRowAppearance>>>();
  const data = child(worksheet, "sheetData");
  for (const element of data ? children(data, "row") : []) {
    const row = readIndex(element, "r"), layout = readRowAppearance(element);
    if (row && row <= workbookRows && layout) rows.set(row - 1, layout);
  }
  return createXlsxDrawingLayout(readSheetAppearance(worksheet, sheetId, rows, {}));
}
