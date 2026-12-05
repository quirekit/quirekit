import type { Element } from "@xmldom/xmldom";
import { copyWorkbookPrintLayout, defaultWorkbookPrintLayout, defaultWorkbookPrintTextMargin, sameWorkbookPrintPageText, type WorkbookPrintPaper,
  type WorkbookWorksheetPrintLayout, type WorkbookWorksheetPrintPatch } from "@quirekit/workbook";
import { child, children, isTrue } from "../../opc/xml";
import { readXlsxPrintBreaks, writeXlsxPrintBreaks } from "./breaks";
import { afterXlsxPrintElements, ensureXlsxPrintElement } from "./elements";
import { readXlsxPrintPageText, writeXlsxPrintPageText } from "./page-text";

const nativeDefaultMargins = { left: 0.7, right: 0.7, top: 0.75, bottom: 0.75, header: defaultWorkbookPrintTextMargin, footer: defaultWorkbookPrintTextMargin } as const;
const paperIds: Readonly<Record<WorkbookPrintPaper, number>> = { letter: 1, legal: 5, a3: 8, a4: 9, a5: 11, b5: 13 };
const paperById = new Map(Object.entries(paperIds).map(([name, id]) => [id, name as WorkbookPrintPaper]));
const marginKeys = ["left", "right", "top", "bottom", "header", "footer"] as const;
const setupKeys = ["paperSize", "orientation", "scale", "fitToWidth", "fitToHeight", "pageOrder"] as const;
const centeringKeys = ["horizontalCentered", "verticalCentered"] as const;
const afterPageSetup = ["headerFooter", "rowBreaks", "colBreaks", ...afterXlsxPrintElements];

/** @param element - Optional native layout element. @param name - Numeric attribute. @param fallback - Implicit native setting.
 * @returns Explicit or implicit native number. */
function numberAttribute(element: Element | undefined, name: string, fallback: number): number {
  return element?.hasAttribute(name) ? Number(element.getAttribute(name)) : fallback;
}

/** @param sheet - Original worksheet. @param ranges - Scope and titles from the workbook part.
 * @returns Compatible native layout, or undefined when no print settings are authored. */
export function readXlsxPageSetup(sheet: Element, ranges: WorkbookWorksheetPrintPatch): WorkbookWorksheetPrintLayout | undefined {
  const setup = child(sheet, "pageSetup"), margins = child(sheet, "pageMargins"), print = child(sheet, "printOptions");
  const userSize = setup?.hasAttribute("paperWidth") || setup?.hasAttribute("paperHeight");
  const paper = paperById.get(numberAttribute(setup, "paperSize", 1));
  const orientation = setup?.getAttribute("orientation"), order = setup?.getAttribute("pageOrder");
  const properties = child(sheet, "sheetPr");
  const flags = properties && child(properties, "pageSetUpPr");
  const fit = isTrue(flags?.getAttribute("fitToPage"));
  const gridlines = isTrue(print?.getAttribute("gridLines"));
  const horizontalCentered = isTrue(print?.getAttribute("horizontalCentered"));
  const verticalCentered = isTrue(print?.getAttribute("verticalCentered"));
  const physical = {
    left: numberAttribute(margins, "left", nativeDefaultMargins.left), right: numberAttribute(margins, "right", nativeDefaultMargins.right),
    top: numberAttribute(margins, "top", nativeDefaultMargins.top), bottom: numberAttribute(margins, "bottom", nativeDefaultMargins.bottom),
    header: numberAttribute(margins, "header", nativeDefaultMargins.header), footer: numberAttribute(margins, "footer", nativeDefaultMargins.footer)
  };
  if (!paper || userSize || (orientation && !["default", "portrait", "landscape"].includes(orientation))
    || (order && order !== "downThenOver" && order !== "overThenDown")
    || isTrue(print?.getAttribute("headings"))
    || ["blackAndWhite", "draft"].some(name => isTrue(setup?.getAttribute(name)))) {
    throw new Error("工作表含暂未支持的纸型或打印方式。");
  }
  const rowBreaks = readXlsxPrintBreaks(sheet, "row"), columnBreaks = readXlsxPrintBreaks(sheet, "column");
  const pageText = readXlsxPrintPageText(sheet);
  const firstPageNumber = isTrue(setup?.getAttribute("useFirstPageNumber")) ? numberAttribute(setup, "firstPageNumber", 1) : undefined;
  if (!Object.keys(ranges).length && !fit && !gridlines && !horizontalCentered && !verticalCentered
    && !setupKeys.some(key => setup?.hasAttribute(key))
    && !rowBreaks.length && !columnBreaks.length && !pageText && firstPageNumber === undefined
    && marginKeys.every(key => physical[key] === nativeDefaultMargins[key])) return;
  const width = numberAttribute(setup, "fitToWidth", 1), height = numberAttribute(setup, "fitToHeight", 1);
  const scaling = fit && (width || height) ? { kind: "fit" as const, width, height }
    : { kind: "percent" as const, percent: numberAttribute(setup, "scale", 100) };
  return copyWorkbookPrintLayout({ ...defaultWorkbookPrintLayout, ...ranges, paper, landscape: orientation === "landscape",
    pageOrder: order === "overThenDown" ? order : "downThenOver", margins: physical, gridlines, horizontalCentered, verticalCentered,
    scaling, rowBreaks, columnBreaks, firstPageNumber, pageText });
}

/** @param sheet - Mutable native worksheet. @param before - Parsed previous layout. @param after - Layout being saved. */
export function writeXlsxPageSetup(sheet: Element, before: WorkbookWorksheetPrintLayout | undefined,
  after: WorkbookWorksheetPrintLayout | undefined): void {
  const properties = child(sheet, "sheetPr");
  writeXlsxPrintBreaks(sheet, "row", after?.rowBreaks);
  writeXlsxPrintBreaks(sheet, "column", after?.columnBreaks);
  if (!after || !sameWorkbookPrintPageText(before?.pageText, after.pageText)) writeXlsxPrintPageText(sheet, after?.pageText);
  if (!after) {
    const setup = child(sheet, "pageSetup"), print = child(sheet, "printOptions"), margins = child(sheet, "pageMargins");
    for (const key of [...setupKeys, "firstPageNumber", "useFirstPageNumber"]) setup?.removeAttribute(key);
    if (properties) child(properties, "pageSetUpPr")?.removeAttribute("fitToPage");
    for (const key of ["gridLines", "gridLinesSet", ...centeringKeys]) print?.removeAttribute(key);
    if (margins) for (const [key, value] of Object.entries(nativeDefaultMargins)) margins.setAttribute(key, String(value));
    return;
  }
  // A named area or title change alone leaves the producer's physical settings intact.
  const changedMargins = !before || marginKeys.some(key => before.margins[key] !== after.margins[key]);
  if (changedMargins) {
    const margins = ensureXlsxPrintElement(sheet, "pageMargins", ["pageSetup", ...afterPageSetup]);
    for (const key of marginKeys) margins.setAttribute(key, String(after.margins[key] ?? nativeDefaultMargins[key]));
  }
  const gridlinesChanged = before?.gridlines !== after.gridlines;
  const centeringChanged = centeringKeys.filter(key => (before?.[key] ?? false) !== (after[key] ?? false));
  if (gridlinesChanged || centeringChanged.length) {
    const print = ensureXlsxPrintElement(sheet, "printOptions", ["pageMargins", "pageSetup", ...afterPageSetup]);
    if (gridlinesChanged) {
      print.setAttribute("gridLines", after.gridlines ? "1" : "0");
      print.setAttribute("gridLinesSet", "1");
    }
    for (const key of centeringChanged) {
      if (after[key]) print.setAttribute(key, "1");
      else print.removeAttribute(key);
    }
  }
  const scaleChanged = !before || JSON.stringify(before.scaling) !== JSON.stringify(after.scaling);
  const startChanged = before?.firstPageNumber !== after.firstPageNumber;
  if (before?.paper === after.paper && before.landscape === after.landscape && before.pageOrder === after.pageOrder && !scaleChanged && !startChanged) return;
  const setup = ensureXlsxPrintElement(sheet, "pageSetup", afterPageSetup);
  if (startChanged) {
    if (after.firstPageNumber === undefined) {
      setup.removeAttribute("firstPageNumber");
      setup.removeAttribute("useFirstPageNumber");
    } else {
      setup.setAttribute("firstPageNumber", String(after.firstPageNumber));
      setup.setAttribute("useFirstPageNumber", "1");
    }
  }
  if (before?.paper !== after.paper) setup.setAttribute("paperSize", String(paperIds[after.paper]));
  if (before?.landscape !== after.landscape) setup.setAttribute("orientation", after.landscape ? "landscape" : "portrait");
  if (before?.pageOrder !== after.pageOrder) setup.setAttribute("pageOrder", after.pageOrder);
  if (scaleChanged) {
    // The owning sheet flag is required even when the page dimensions are explicitly set.
    const sheetPr = properties ?? ensureXlsxPrintElement(sheet, "sheetPr", children(sheet).map(node => node.localName ?? ""));
    const membership = ensureXlsxPrintElement(sheetPr, "pageSetUpPr");
    const scale = after.scaling;
    membership.setAttribute("fitToPage", scale.kind === "fit" ? "1" : "0");
    if (scale.kind === "fit") {
      setup.setAttribute("fitToWidth", String(scale.width));
      setup.setAttribute("fitToHeight", String(scale.height));
      setup.removeAttribute("scale");
    } else {
      setup.setAttribute("scale", String(scale.percent));
      setup.removeAttribute("fitToWidth");
      setup.removeAttribute("fitToHeight");
    }
  }
}
