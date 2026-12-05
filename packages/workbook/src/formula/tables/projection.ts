import type { WorkbookAddress, WorkbookRange } from "../../model/types";
import { workbookSourceTableAt } from "../../presentation/table/styles/source";
import type { WorkbookSourceTable } from "../../presentation/table/styles/types";
import type { WorkbookAppearance } from "../../presentation/types";
import { formatWorkbookNameTarget } from "../names/target";
import { scanWorkbookFormula } from "../tokens";
import { readWorkbookTableSelectors } from "./syntax";
import type { WorkbookTableSelectors } from "./types";

/** @param table - Source table rectangle including headings and totals. @returns Its data body, when nonempty. */
export function workbookStructuredTableData(table: Pick<WorkbookSourceTable, "range" | "header" | "totals">): WorkbookRange | undefined {
  const startRow = table.range.startRow + Number(table.header), endRow = table.range.endRow - Number(table.totals);
  if (startRow <= endRow) return { ...table.range, startRow, endRow };
}

/** @param table - Containing or named table. @param selectors - Explicit portions and interval.
 * @param columns - Case-folded header positions. @param formulaRow - Origin of the formula in its sheet.
 * @returns Its region, a standard reference error, or undefined for a shape the calculator cannot represent. */
function tableReference(table: WorkbookSourceTable, selectors: WorkbookTableSelectors, columns: ReadonlyMap<string, number>,
  formulaRow?: number): WorkbookRange | "#REF!" | "#VALUE!" | undefined {
  const range = table.range;
  const data = workbookStructuredTableData(table);
  const spans = selectors.sections.map(section => {
    switch (section) {
      case "all": return range;
      case "headers": return table.header ? { startRow: range.startRow, endRow: range.startRow } : undefined;
      case "totals": return table.totals ? { startRow: range.endRow, endRow: range.endRow } : undefined;
      case "data": return data;
      case "row":
        return data && formulaRow !== undefined && formulaRow >= data.startRow && formulaRow <= data.endRow
          ? { startRow: formulaRow, endRow: formulaRow } : undefined;
    }
  });
  if (spans.some(span => !span)) {
    if (selectors.sections.includes("row")) return "#VALUE!";
    if (!table.header && selectors.sections.includes("headers")) return "#REF!";
    if (!table.totals && selectors.sections.includes("totals")) return "#REF!";
    return;
  }
  const ordered = spans.map(span => span!).sort((a, b) => a.startRow - b.startRow);
  if (ordered.some((span, index) => index > 0 && span.startRow > ordered[index - 1]!.endRow + 1)) return;
  const first = selectors.first === undefined ? 0 : columns.get(selectors.first.name.toUpperCase());
  const last = selectors.last !== undefined ? columns.get(selectors.last.name.toUpperCase())
    : selectors.first === undefined ? range.endColumn - range.startColumn : first;
  if (first === undefined || last === undefined) return "#REF!";
  return { ...range, startRow: ordered[0]!.startRow, endRow: ordered.at(-1)!.endRow,
    startColumn: range.startColumn + Math.min(first, last), endColumn: range.startColumn + Math.max(first, last) };
}

/** @param appearance - Source table rectangles retained by the workbook. @param sheetName - Current name by sheet ID.
 * @returns Scoped projection for explicit bracketed and same-table references, leaving authored text intact. */
export function createWorkbookStructuredFormulaProjection(appearance: WorkbookAppearance | undefined,
  sheetName: (id: string) => string | undefined) {
  const names = new Map<string, WorkbookSourceTable>();
  const headings = new Map<WorkbookSourceTable, ReadonlyMap<string, number>>();
  const duplicate = new Set<string>();
  for (const sheet of appearance?.sheets.values() ?? []) for (const table of sheet.tables ?? []) {
    if (!table.columns?.length || !sheetName(table.range.sheetId)) continue;
    const key = table.name.toUpperCase();
    if (names.has(key)) duplicate.add(key);
    names.set(key, table);
    headings.set(table, new Map(table.columns.map((column, index) => [column.toUpperCase(), index])));
  }
  for (const name of duplicate) names.delete(name);
  const byId = new Map([...names.values()].flatMap(table => table.id ? [[table.id, table] as const] : []));

  /** @param formula - Input unchanged in the workbook. @param address - Owning position, if the expression has one.
   * @param localTableId - Explicit owner of a table formula template, which may not yet have a cell.
   * @returns Formula bound to sheet coordinates, or undefined if the engine cannot represent the requested combination. */
  function project(formula: string, address?: WorkbookAddress, localTableId?: string): string | undefined {
    if (!formula.includes("[") || !names.size) return formula;
    const tokens = [...scanWorkbookFormula(formula)];
    let result = "", written = 0;
    for (const [index, token] of tokens.entries()) {
      if (token.kind !== "opaque" || !token.text.startsWith("[")) continue;
      const previous = tokens[index - 1], next = tokens[index + 1];
      // An external workbook's bracket is part of a sheet qualifier and remains owned by the native parser.
      if (next?.text === "!" || tokens[index + 2]?.text === "!" || tokens[index - 2]?.text === "!") continue;
      const explicit = previous?.kind === "word" && previous.end === token.start;
      const table = explicit ? names.get(previous.text.toUpperCase())
        : localTableId !== undefined ? byId.get(localTableId)
        : address && workbookSourceTableAt(appearance?.sheets.get(address.sheetId), address);
      const columns = table && headings.get(table);
      if (!table || !columns) continue;
      const selectors = readWorkbookTableSelectors(token.text);
      if (!selectors) return;
      const reference = tableReference(table, selectors, columns, address?.row);
      if (!reference) return;
      result += formula.slice(written, explicit ? previous.start : token.start)
        + (typeof reference === "string" ? reference : formatWorkbookNameTarget({ kind: "range", range: reference }, id => sheetName(id)!).slice(1));
      written = token.end;
    }
    return written ? result + formula.slice(written) : formula;
  }
  return { tables: [...names.values()], project };
}
