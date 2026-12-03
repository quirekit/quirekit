import type { Element } from "@xmldom/xmldom";
import { formatWorkbookRange, parseWorkbookRange, type WorkbookSheet } from "@quirekit/workbook";
import { child, children, readIndex, spreadNs } from "../../opc/xml";
import { readPrintReferences } from "./print";

/** @param node - Workbook defined name. @returns Whether it declares the worksheet's native AutoFilter range. */
export function isFilterDatabaseName(node: Element): boolean {
  return node.getAttribute("name")?.toUpperCase() === "_XLNM._FILTERDATABASE";
}

/** @param node - Workbook defined name. @returns Whether it identifies a worksheet filter range or its criteria. */
export function isWorksheetFilterName(node: Element): boolean {
  return isFilterDatabaseName(node) || node.getAttribute("name")?.toUpperCase() === "_XLNM.CRITERIA";
}

/** @param names - Native filter database definitions. @param directory - Original worksheet directory and filters.
 * @returns Whether each local name belongs to exactly one understood native range. */
export function validateFilterDatabaseNames(names: readonly Element[], directory: readonly WorkbookSheet[]): boolean {
  const used = new Set<string>();
  const valid = names.every(node => {
    const index = readIndex(node, "localSheetId") ?? -1;
    const owner = directory[index];
    if (!owner?.autoFilter) return false;
    const database = isFilterDatabaseName(node);
    const key = `${index}:${database ? "list" : "criteria"}`;
    const expected = database ? owner.autoFilter.range : owner.autoFilter.advanced?.criteria;
    if (!expected || used.has(key)) return false;
    const references = readPrintReferences(node, owner.name);
    if (references?.length !== 1) return false;
    try {
      const range = parseWorkbookRange(owner.id, references[0]!);
      used.add(key);
      return formatWorkbookRange(range) === formatWorkbookRange(expected);
    } catch { return false; }
  });
  return valid && directory.every(({ autoFilter }, index) => !autoFilter?.advanced || used.has(`${index}:list`)
    && (!autoFilter.advanced.criteria || used.has(`${index}:criteria`)));
}

/** @param workbook - Native workbook root. @param directory - Current worksheet order, names, and filter ranges. */
export function writeFilterDatabaseNames(workbook: Element, directory: readonly WorkbookSheet[]): void {
  let names = child(workbook, "definedNames");
  if (names) {
    for (const node of children(names, "definedName").filter(isWorksheetFilterName)) names.removeChild(node);
  }
  const document = workbook.ownerDocument!;
  for (const [index, sheet] of directory.entries()) {
    if (!sheet.autoFilter) continue;
    if (!names) {
      names = document.createElementNS(spreadNs, "definedNames");
      const sheets = child(workbook, "sheets")!;
      const external = child(workbook, "externalReferences");
      workbook.insertBefore(names, (external ?? sheets).nextSibling);
    }
    const qualifier = "'" + sheet.name.replaceAll("'", "''") + "'!";
    const { range, advanced } = sheet.autoFilter;
    for (const [key, ref] of [["_xlnm._FilterDatabase", range], ["_xlnm.Criteria", advanced?.criteria]] as const) {
      if (!ref) continue;
      const definition = document.createElementNS(spreadNs, "definedName");
      definition.setAttribute("name", key);
      definition.setAttribute("localSheetId", String(index));
      if (key === "_xlnm._FilterDatabase") definition.setAttribute("hidden", "1");
      definition.textContent = qualifier + formatWorkbookRange(ref).replace(/([A-Z]+)([0-9]+)/gu, "$$$1$$$2");
      names.appendChild(definition);
    }
  }
  if (names && children(names, "definedName").length === 0) workbook.removeChild(names);
}
