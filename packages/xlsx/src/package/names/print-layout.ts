import type { Element } from "@xmldom/xmldom";
import { formatWorkbookPrintArea, formatWorkbookPrintTitles, parseWorkbookPrintArea, parseWorkbookPrintTitles,
  type WorkbookWorksheetPrintPatch, type WorkbookSheet } from "@quirekit/workbook";
import { child, children, readIndex, spreadNs } from "../../opc/xml";
import { ensureXlsxDefinedNames } from "./defined";
import { readPrintReferences } from "./print";

const areaName = "_xlnm.Print_Area";
const titleName = "_xlnm.Print_Titles";

/** @param definitions - Native names for one worksheet. @param sheet - Owning sheet name.
 * @returns Workbook-relative print area and titles, or an error for unsupported name semantics. */
export function readXlsxPrintRanges(definitions: readonly Element[], sheet: string): WorkbookWorksheetPrintPatch {
  const result: { -readonly [Field in keyof WorkbookWorksheetPrintPatch]: WorkbookWorksheetPrintPatch[Field] } = {};
  const seen = new Set<string>();
  for (const definition of definitions) {
    const name = definition.getAttribute("name")!;
    const references = readPrintReferences(definition, sheet);
    if (!references || seen.has(name)) throw new Error("无法解析打印区域或标题。");
    seen.add(name);
    if (name === areaName) result.areas = references.map(parseWorkbookPrintArea);
    else for (const reference of references) {
      const row = /^\$\d/u.test(reference);
      const key = row ? "titleRows" : "titleColumns";
      if (result[key]) throw new Error("无法解析多段打印标题。");
      result[key] = parseWorkbookPrintTitles(reference, row ? "row" : "column");
    }
  }
  return result;
}

/** @param root - Workbook after its sheet directory is finalized. @param sheet - Committed sheet.
 * @param index - Final worksheet index. @param previous - Retained state, including the source of a copy. */
export function writeXlsxPrintRanges(root: Element, sheet: WorkbookSheet, index: number, previous?: WorkbookSheet): void {
  const old = previous?.view?.printLayout, next = sheet.view?.printLayout;
  const qualifier = "'" + sheet.name.replaceAll("'", "''") + "'!";
  /** @param layout - Saved settings before or after editing. @returns Absolute native title expressions. */
  const titles = (layout: typeof next) => [
    ...(layout?.titleRows ? [formatWorkbookPrintTitles(layout.titleRows, "row", true)] : []),
    ...(layout?.titleColumns ? [formatWorkbookPrintTitles(layout.titleColumns, "column", true)] : [])
  ];
  const refs = [
    [areaName, old?.areas.map(area => formatWorkbookPrintArea(area, true)) ?? [], next?.areas.map(area => formatWorkbookPrintArea(area, true)) ?? []],
    [titleName, titles(old), titles(next)]
  ] as const;
  for (const [name, prior, ranges] of refs) {
    if (prior.join(",") === ranges.join(",")) continue;
    const names = ranges.length ? ensureXlsxDefinedNames(root) : child(root, "definedNames");
    if (!names) continue;
    const definition = children(names, "definedName").find(node => node.getAttribute("name") === name && readIndex(node, "localSheetId") === index);
    if (ranges.length) {
      const node = definition ?? root.ownerDocument!.createElementNS(spreadNs, "definedName");
      node.setAttribute("name", name);
      node.setAttribute("localSheetId", String(index));
      node.textContent = ranges.map(range => qualifier + range).join(",");
      if (!definition) names.appendChild(node);
    } else if (definition) {
      names.removeChild(definition);
      if (!children(names, "definedName").length) root.removeChild(names);
    }
  }
}
