import { indexWorkbookValidationRules, isWorkbookTextValidationType, parseWorkbookInput, parseWorkbookValidationEntry, workbookStructuredTableHeaderAt, workbookTransactionCellLimit,
  type WorkbookCell, type WorkbookSession } from "@quirekit/workbook";
import type { GridClipboardDestination } from "./types";

/**
 * @param value - A single clipboard field.
 * @returns Field escaped for plain tab-separated text.
 */
export function quoteGridClipboardField(value: string): string {
  return /[\t\r\n"]/u.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
}

/**
 * @param text - Tab-separated text, with spreadsheet quotation rules.
 * @returns Raw clipboard fields before assigning each field's type at its actual destination.
 */
export function readGridClipboardText(text: string): string[][] {
  if (text.length > 4_000_000) throw new Error("剪贴板内容超过单次粘贴范围。");
  const rows: string[][] = [[]];
  let field = "";
  let quoted = false;
  let fieldCount = 0;

  /** Records the next field without allocating beyond the workbook edit budget. */
  function appendField(): void {
    if (++fieldCount > workbookTransactionCellLimit) throw new Error("请选择较小的区域粘贴。");
    rows.at(-1)!.push(field);
  }

  for (let index = 0; index < text.length; index++) {
    const character = text[index]!;
    if (quoted) {
      if (character === '"' && text[index + 1] === '"') { field += '"'; index++; }
      else if (character === '"') quoted = false;
      else field += character;
    } else if (character === '"' && field === "") {
      quoted = true;
    } else if (character === "\t" || character === "\n" || character === "\r") {
      appendField();
      field = "";
      if (character !== "\t") {
        if (character === "\r" && text[index + 1] === "\n") index++;
        if (index + 1 < text.length) rows.push([]);
        else return rows;
      }
    } else field += character;
  }
  appendField();
  return rows;
}

/** @param fields - Already oriented clipboard text. @param valuesOnly - Treat formula-looking strings as literal text.
 * @param workbook - Destination worksheet rules. @param target - Exact placement of clipboard rows.
 * @returns Parsed inputs following the rules at their actual destinations. */
export function interpretGridClipboardText(fields: readonly (readonly (string | null)[])[], valuesOnly: boolean, workbook: WorkbookSession,
  { range, rows }: GridClipboardDestination): (WorkbookCell | null)[][] {
  const rules = workbook.dataValidations(range.sheetId, range)
    .filter(({ definition }) => definition.type === "progress" || isWorkbookTextValidationType(definition.type));
  const ruleAt = rules.length ? indexWorkbookValidationRules(rules) : undefined;
  return fields.map((row, index) => row.map((value, column) => {
    if (value === null) return null;
    const literal = valuesOnly && value.startsWith("=");
    const address = { sheetId: range.sheetId, row: rows[index]!, column: range.startColumn + column };
    if (workbookStructuredTableHeaderAt(workbook, address)) return parseWorkbookInput(value, undefined, true);
    const type = ruleAt?.(address.sheetId, address.row, address.column)?.type;
    if (type === "progress" && value === "%") return { kind: "value", value };
    return parseWorkbookValidationEntry(value,
      type === "progress" && !value.trimEnd().endsWith("%") ? undefined : type, literal ? value : undefined,
      workbook.readFormat(address).numberFormat);
  }));
}
