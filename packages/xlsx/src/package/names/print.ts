import type { Element } from "@xmldom/xmldom";
import type { WorkbookWorksheetIdentity } from "@quirekit/workbook";
import { child, children, readIndex } from "../../opc/xml";

const printName = /^_xlnm\.(Print_Area|Print_Titles)$/u;
const printReference = /^(?:'((?:[^']|'')+)'|([^'!,\s]+))!(\$[A-Z]{1,3}\$[1-9]\d*(?::\$[A-Z]{1,3}\$[1-9]\d*)?|\$[A-Z]{1,3}:\$[A-Z]{1,3}|\$[1-9]\d*:\$[1-9]\d*)(?=\s*(?:,|$))/iu;

/** @param definition - Native defined-name node. @returns Whether Excel reserves this name for printing. */
export function isPrintName(definition: Element): boolean {
  return printName.test(definition.getAttribute("name") ?? "");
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
