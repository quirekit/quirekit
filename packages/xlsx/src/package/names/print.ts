import type { Element } from "@xmldom/xmldom";
import type { WorkbookWorksheetIdentity } from "@quirekit/workbook";
import { child, children, readIndex } from "../../opc/xml";

const printName = /^_xlnm\.(Print_Area|Print_Titles)$/u;
const printReference = /^(?:'((?:[^']|'')+)'|([^'!,\s]+))!(\$[A-Z]{1,3}\$[1-9]\d*(?::\$[A-Z]{1,3}\$[1-9]\d*)?|\$[A-Z]{1,3}:\$[A-Z]{1,3}|\$[1-9]\d*:\$[1-9]\d*)(?=\s*(?:,|$))/iu;
/** WPS stores its repeated bottom title as an absolute worksheet-scoped row reference. */
export const bottomPrintName = "Print_Bottom_Titles";

/** @param definition - Native defined-name node. @returns Whether the name describes a supported Excel or WPS print setting. */
export function isPrintName(definition: Element): boolean {
  const name = definition.getAttribute("name") ?? "";
  if (printName.test(name)) return true;
  if (name !== bottomPrintName || readIndex(definition, "localSheetId") === undefined) return false;
  const expression = definition.textContent?.trim() ?? "";
  const match = printReference.exec(expression);
  return Boolean(match && match[0] === expression && /^\$\d/u.test(match[3]!));
}

/**
 * Parse only absolute references to the owning sheet. Quoted sheet names may contain commas.
 * @param definition - Native print area or print titles.
 * @param ownerName - Worksheet name at the original local index.
 * @returns The range expressions suitable for requalifying, or undefined for unsupported definitions.
 */
export function readPrintReferences(definition: Element, ownerName: string): string[] | undefined {
  let remaining = (definition.textContent ?? "").trim();
  const ranges: string[] = [];
  for (;;) {
    const match = printReference.exec(remaining);
    if (!match || (match[1]?.replaceAll("''", "'") ?? match[2])?.toUpperCase() !== ownerName.toUpperCase()) return;
    ranges.push(match[3]!);
    remaining = remaining.slice(match[0].length).trimStart();
    if (!remaining) return ranges;
    remaining = remaining.slice(1).trimStart();
  }
}

/** @param workbook - Native workbook part. @param before - Original worksheet order.
 * @param after - Committed worksheet order. */
export function updatePrintNames(workbook: Element, before: readonly WorkbookWorksheetIdentity[], after: readonly WorkbookWorksheetIdentity[]): void {
  const names = child(workbook, "definedNames");
  if (!names) return;
  const indices = new Map(after.map(({ id }, index) => [id, index]));
  for (const definition of children(names, "definedName").filter(isPrintName)) {
    const original = before[readIndex(definition, "localSheetId") ?? -1];
    const references = original && readPrintReferences(definition, original.name);
    if (!references) throw new Error("原文件的打印区域或打印标题无法随工作表安全调整。");
    for (const [index, sheet] of after.entries()) {
      if (sheet.origin?.sheetId !== original.id) continue;
      const copy = definition.cloneNode(true) as Element;
      writePrintName(copy, index, sheet.name, references);
      names.appendChild(copy);
    }
    const index = indices.get(original.id);
    if (index === undefined) names.removeChild(definition);
    else writePrintName(definition, index, after[index]!.name, after[index]!.name !== original.name ? references : undefined);
  }
  if (!children(names, "definedName").length) workbook.removeChild(names);
}

/** @param definition - Native print definition. @param index - Worksheet position.
 * @param name - Committed worksheet name. @param references - Optional absolute ranges to requalify. */
function writePrintName(definition: Element, index: number, name: string, references?: readonly string[]): void {
  definition.setAttribute("localSheetId", String(index));
  if (!references) return;
  const qualifier = "'" + name.replaceAll("'", "''") + "'!";
  definition.textContent = references.map(reference => qualifier + reference).join(",");
}
