import type { Element } from "@xmldom/xmldom";
import { workbookColumns, workbookRows, type WorkbookDrawingPoint } from "@quirekit/workbook";
import { child } from "../../opc/xml";
import { emuPerCssPixel } from "../namespaces";

/** @param node - Drawing part's cell anchor. @returns Safe zero-based cell and 96-DPI offsets. */
export function readDrawingMarker(node: Element | undefined): WorkbookDrawingPoint | null {
  if (!node) return null;
  const [row, column, x, y] = ["row", "col", "colOff", "rowOff"].map(name => {
    const value = child(node, name)?.textContent;
    return value && /^[+-]?\d+$/u.test(value.trim()) ? Number(value) : NaN;
  });
  if (row === undefined || column === undefined || x === undefined || y === undefined
    || ![row, column, x, y].every(Number.isSafeInteger) || row < 0 || column < 0 || row >= workbookRows || column >= workbookColumns) return null;
  return { row, column, x: x / emuPerCssPixel, y: y / emuPerCssPixel };
}
