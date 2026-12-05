import type { Element } from "@xmldom/xmldom";
import { copyWorkbookDefinedNames, formatWorkbookNameTarget, formatWorkbookSpillReferences, parseWorkbookNameTarget,
  type WorkbookDefinedName, type WorkbookWorksheetIdentity } from "@quirekit/workbook";
import { child, children, readIndex, spreadNs } from "../../opc/xml";
import { isWorksheetFilterName } from "./filter";
import { bottomPrintName, isPrintName } from "./print";

const attributes = new Set(["name", "localSheetId", "comment", "hidden"]);
const procedureFlags = new Set(["function", "vbProcedure"]);

/** @param element - One entry in the Workbook part. @returns Whether it belongs to the user catalog. */
function isUserName(element: Element): boolean { return !isPrintName(element) && !isWorksheetFilterName(element); }

/** @param nodes - Workbook-defined name elements. @param directory - Original worksheet positions.
 * @param restrictions - Read-only diagnostics for retained features. @returns Supported user definitions. */
export function readWorkbookDefinedNames(nodes: readonly Element[], directory: readonly WorkbookWorksheetIdentity[],
  restrictions: Set<string>): readonly WorkbookDefinedName[] {
  const definitions: WorkbookDefinedName[] = [];
  for (const [index, node] of nodes.entries()) {
    if (!isUserName(node)) continue;
    try {
      // Calc may explicitly turn off procedure flags on an ordinary range name.
      if (Array.from(node.attributes).some(attribute => !attributes.has(attribute.name)
        && !(procedureFlags.has(attribute.name) && (attribute.value === "false" || attribute.value === "0"))) || children(node).length) {
        throw new Error("Unknown defined-name metadata.");
      }
      const scopeIndex = readIndex(node, "localSheetId");
      const scopeSheetId = scopeIndex !== undefined ? directory[scopeIndex]?.id : undefined;
      if (node.hasAttribute("localSheetId") && !scopeSheetId) throw new Error("Unknown defined-name scope.");
      const hidden = node.hasAttribute("hidden") ? node.getAttribute("hidden") : null;
      if (hidden !== null && !["0", "1", "false", "true"].includes(hidden)) throw new Error("Unknown name visibility.");
      const name = node.getAttribute("name") ?? "";
      const target = parseWorkbookNameTarget(node.textContent ?? "", directory);
      definitions.push({ id: "xlsx-defined-name-" + index, name, scopeSheetId, target, comment: node.getAttribute("comment") ?? undefined,
        ...(hidden === "1" || hidden === "true" ? { hidden: true } : {}) });
    } catch { restrictions.add("相对或动态定义名称"); }
  }
  try { return copyWorkbookDefinedNames(definitions, directory); }
  catch {
    restrictions.add("无效或重复的定义名称");
    return [];
  }
}

/** @param workbook - Native Workbook root. @returns Name container inserted in Workbook schema order. */
export function ensureXlsxDefinedNames(workbook: Element): Element {
  const existing = child(workbook, "definedNames");
  if (existing) return existing;
  const created = workbook.ownerDocument!.createElementNS(spreadNs, "definedNames");
  const preceding = child(workbook, "externalReferences") ?? child(workbook, "functionGroups") ?? child(workbook, "sheets")!;
  workbook.insertBefore(created, preceding.nextSibling);
  return created;
}

/** @param workbook - Workbook part. @param definitions - Currently committed names.
 * @param directory - Final worksheet order and display names.
 * @param slicerNames - Native view registrations validated by the pivot codec. */
export function writeWorkbookDefinedNames(workbook: Element, definitions: readonly WorkbookDefinedName[],
  directory: readonly WorkbookWorksheetIdentity[], slicerNames: Iterable<string> = []): void {
  const checked = copyWorkbookDefinedNames(definitions, directory);
  const names = checked.length ? ensureXlsxDefinedNames(workbook) : child(workbook, "definedNames");
  if (!names) return;
  const bottomOwners = new Set(children(names, "definedName").filter(node => node.getAttribute("name") === bottomPrintName && isPrintName(node))
    .map(node => directory[readIndex(node, "localSheetId") ?? -1]?.id));
  if (checked.some(definition => definition.scopeSheetId !== undefined && bottomOwners.has(definition.scopeSheetId)
    && definition.name.toUpperCase() === bottomPrintName.toUpperCase())) {
    throw new Error("该工作表的普通名称与底端打印标题同名，请改名后再保存 XLSX。");
  }
  const reserved = new Set([...slicerNames].map(name => name.toUpperCase()));
  if (checked.some(definition => definition.scopeSheetId === undefined && reserved.has(definition.name.toUpperCase()))) {
    throw new Error("工作簿定义名称与已有切片器同名，请调整名称后再保存 XLSX。");
  }
  for (const node of children(names, "definedName").filter(isUserName)) {
    if (!node.hasAttribute("localSheetId") && reserved.has(node.getAttribute("name")?.toUpperCase() ?? "")) continue;
    names.removeChild(node);
  }
  const sheets = new Map(directory.map((sheet, index) => [sheet.id, { name: sheet.name, index }]));
  for (const definition of checked) {
    const node = workbook.ownerDocument!.createElementNS(spreadNs, "definedName");
    node.setAttribute("name", definition.name);
    if (definition.scopeSheetId) node.setAttribute("localSheetId", String(sheets.get(definition.scopeSheetId)!.index));
    if (definition.comment) node.setAttribute("comment", definition.comment);
    if (definition.hidden) node.setAttribute("hidden", "1");
    const expression = formatWorkbookNameTarget(definition.target, id => sheets.get(id)!.name).slice(1);
    node.textContent = formatWorkbookSpillReferences(expression, "function").formula;
    names.appendChild(node);
  }
  if (!children(names, "definedName").length) workbook.removeChild(names);
}
