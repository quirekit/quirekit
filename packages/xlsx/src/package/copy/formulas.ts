import type { Element } from "@xmldom/xmldom";
import { child, children, spreadNs } from "../../opc/xml";

/** @param cell - Formula with a saved result. @param formula - Expression node to remove. @param sheet - Target worksheet name. */
function freezeCell(cell: Element, formula: Element, sheet: string): void {
  const value = child(cell, "v");
  const type = cell.getAttribute("t");
  if (!value || (!value.textContent && type !== "str")) {
    throw new Error(`${sheet}!${cell.getAttribute("r")} 引用了副本之外的数据，缺少可保存的计算结果。`);
  }
  if (type === "str") {
    const document = cell.ownerDocument!;
    const inline = document.createElementNS(spreadNs, "is");
    const text = document.createElementNS(spreadNs, "t");
    text.setAttribute("xml:space", "preserve");
    text.textContent = value.textContent;
    inline.appendChild(text);
    cell.replaceChild(inline, value);
    cell.setAttribute("t", "inlineStr");
  }
  cell.removeAttribute("cm");
  cell.removeChild(formula);
}

/** @param worksheet - Copied native sheet. @param name - Target worksheet name.
 * @param dependsOutside - Whether an authored expression depends on an omitted source. */
export function freezeXlsxCopiedCells(worksheet: Element, name: string, dependsOutside: (formula: string) => boolean): void {
  const data = child(worksheet, "sheetData");
  if (!data) throw new Error("复制的工作表缺少数据部件。");
  const shared = new Set<string>();
  const formulas = children(data, "row").flatMap(row => children(row, "c").flatMap(cell => {
    const formula = child(cell, "f");
    if (!formula) return [];
    const text = formula.textContent ?? "";
    const freeze = text !== "" && dependsOutside(text);
    const group = formula.getAttribute("t") === "shared" ? formula.getAttribute("si") : null;
    if (group !== null && freeze) shared.add(group);
    return [{ cell, formula, freeze, group }];
  }));
  // Identify shared masters before changing inputs, so followers use their own published result.
  for (const { cell, formula, freeze, group } of formulas) {
    if (freeze || (group !== null && shared.has(group))) freezeCell(cell, formula, name);
  }
}

/** @param worksheet - Target sheet with cells isolated. @param dependsOutside - Shared reference checker. */
export function checkXlsxCopyRuleFormulas(worksheet: Element, dependsOutside: (formula: string) => boolean): void {
  for (const name of ["formula", "formula1", "formula2", "f"]) {
    for (const formula of Array.from(worksheet.getElementsByTagNameNS("*", name))) {
      if (formula.parentNode?.nodeName === "c" && formula.namespaceURI === spreadNs) continue;
      // The outer element may contain an extension formula element with its own text.
      if (!children(formula).length && dependsOutside(formula.textContent ?? "")) {
        throw new Error("此工作表的条件格式或数据有效性引用了副本之外的数据。");
      }
    }
  }
}

/** @param table - Native structured table copied with its cells. @param dependsOutside - Shared reference checker. */
export function isolateXlsxCopyTableFormulas(table: Element, dependsOutside: (formula: string) => boolean): void {
  const columns = child(table, "tableColumns");
  if (!columns) return;
  for (const column of children(columns, "tableColumn")) {
    for (const kind of ["calculatedColumnFormula", "totalsRowFormula"]) {
      const formula = child(column, kind);
      if (!formula || !dependsOutside(formula.textContent ?? "")) continue;
      column.removeChild(formula);
      if (kind === "totalsRowFormula") column.removeAttribute("totalsRowFunction");
    }
  }
}
