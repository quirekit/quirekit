import type { Element } from "@xmldom/xmldom";
import { hasWorkbookExternalReference, mapWorkbookNameReferences, scanWorkbookFormula, usesWorkbookExternalAiFunction,
  workbookFormulaFunctionName, type WorkbookWorksheetIdentity } from "@quirekit/workbook";
import { child, children, readIndex } from "../../opc/xml";
import { readWorkbookDefinedNames } from "../names/defined";
import { isWorksheetFilterName } from "../names/filter";
import { isPrintName } from "../names/print";

/** @param workbook - Original workbook part. @param sheets - Native directory in source order.
 * @param selectedIndex - Selected position before workbook projection. @param tables - Table names on the selected sheet.
 * @param omittedTables - Table names in omitted sheets. @returns Reference checks and a filtered name writer. */
export function createXlsxCopyReferences(workbook: Element, sheets: readonly WorkbookWorksheetIdentity[], selectedIndex: number,
  tables: ReadonlySet<string>, omittedTables: ReadonlySet<string>) {
  const selected = sheets[selectedIndex]!;
  const name = selected.name.toUpperCase();
  const container = child(workbook, "definedNames");
  const declarations = container ? children(container, "definedName") : [];
  const globals = new Map<string, Element>();
  const locals = new Map<string, Element>();
  const keep = new Set<Element>();
  const supported = new Set<Element>();
  for (const node of declarations) {
    if (isPrintName(node) || isWorksheetFilterName(node)) continue;
    const key = node.getAttribute("name")?.toUpperCase();
    const local = node.hasAttribute("localSheetId");
    const scope = readIndex(node, "localSheetId");
    if (!key || (local && scope !== selectedIndex)) continue;
    (local ? locals : globals).set(key, node);
  }
  for (const definition of readWorkbookDefinedNames(declarations, sheets, new Set())) {
    if (definition.scopeSheetId && definition.scopeSheetId !== selected.id) continue;
    if (definition.target.kind === "range" && definition.target.range.sheetId !== selected.id) continue;
    const node = (definition.scopeSheetId ? locals : globals).get(definition.name.toUpperCase());
    if (!node) continue;
    supported.add(node);
    if (definition.scopeSheetId || definition.target.kind === "range") keep.add(node);
  }

  /** @param formula - Expression at its source coordinates. @returns Whether it requires omitted workbook data. */
  function outside(formula: string): boolean {
    if (hasWorkbookExternalReference(formula) || usesWorkbookExternalAiFunction(formula)) return true;
    const tokens = [...scanWorkbookFormula(formula)];
    for (const [index, token] of tokens.entries()) {
      const next = tokens[index + 1];
      if (next?.text === "!" && tokens[index - 1]?.text !== "#") {
        const qualifier = token.kind === "opaque" && token.text.startsWith("'")
          ? token.text.slice(1, -1).replaceAll("''", "'") : token.text;
        if (qualifier.toUpperCase() !== name || tokens[index - 1]?.text === ":") return true;
      }
      if (token.kind !== "word") continue;
      if (next?.kind === "opaque" && next.text.startsWith("[") && !tables.has(token.text.toUpperCase())) return true;
      if (sheets.length > 1 && next?.text === "(" && workbookFormulaFunctionName(token.text) === "INDIRECT") return true;
    }
    let incomplete = false;
    const uses: Element[] = [];
    mapWorkbookNameReferences(formula, ref => {
      const key = ref.name.toUpperCase();
      const declaration = locals.get(key) ?? (ref.qualifier === undefined ? globals.get(key) : undefined);
      if (declaration && supported.has(declaration)) uses.push(declaration);
      else if (declaration || omittedTables.has(key)) incomplete = true;
      return undefined;
    });
    if (!incomplete) for (const used of uses) keep.add(used);
    return incomplete;
  }

  return {
    outside,
    /** Keeps only names belonging to or used by the target sheet and adjusts the local ordinals. */
    writeNames(): void {
      if (!container) return;
      for (const node of declarations) {
        if ((isPrintName(node) || isWorksheetFilterName(node)) && readIndex(node, "localSheetId") === selectedIndex
          && !outside(node.textContent ?? "")) keep.add(node);
      }
      for (const node of declarations) {
        if (!keep.has(node)) container.removeChild(node);
        else if (node.hasAttribute("localSheetId")) node.setAttribute("localSheetId", "0");
      }
      if (!children(container).length) workbook.removeChild(container);
    }
  };
}
