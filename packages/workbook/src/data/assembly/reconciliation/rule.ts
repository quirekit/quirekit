import { Type } from "typebox";
import { Check } from "typebox/value";
import { WorkbookError } from "../../../model/error";
import { formatWorkbookColumn, parseWorkbookColumn, workbookColumns } from "../../../model/range";
import type { WorkbookCellResult, WorkbookRange } from "../../../model/types";
import type { WorkbookTableReader } from "../types";
import type { WorkbookReconciliationField, WorkbookReconciliationOptions, WorkbookReconciliationReuseOptions, WorkbookReconciliationRule } from "./types";

const fieldSchema = Type.Object({
  offset: Type.Integer({ minimum: 0, maximum: workbookColumns - 1 }),
  // Titles can come from calculated results, independently of the input text limit.
  title: Type.Optional(Type.String({ minLength: 1 }))
}, { additionalProperties: false });
const ruleSchema = Type.Object({
  primaryKey: fieldSchema, primaryAmount: fieldSchema, ledgerId: fieldSchema, ledgerKey: fieldSchema, ledgerAmount: fieldSchema,
  currencies: Type.Optional(Type.Object({ primary: fieldSchema, ledger: fieldSchema }, { additionalProperties: false })),
  headers: Type.Integer({ minimum: 0, maximum: 100 }), decimals: Type.Integer({ minimum: 0, maximum: 6 }), includeHidden: Type.Boolean()
}, { additionalProperties: false });

/** @param value - Rule supplied by the session or file codec. @returns A validated, immutable rule. */
export function copyWorkbookReconciliationRule(value: unknown): WorkbookReconciliationRule {
  if (!Check(ruleSchema, value)) throw new WorkbookError("invalid-input", "The saved reconciliation rule is invalid.");
  const { primaryKey, primaryAmount, ledgerId, ledgerKey, ledgerAmount, currencies, headers, decimals, includeHidden } = value;
  return Object.freeze({ primaryKey: Object.freeze({ ...primaryKey }), primaryAmount: Object.freeze({ ...primaryAmount }),
    ledgerId: Object.freeze({ ...ledgerId }), ledgerKey: Object.freeze({ ...ledgerKey }), ledgerAmount: Object.freeze({ ...ledgerAmount }),
    ...(currencies && { currencies: Object.freeze({ primary: Object.freeze({ ...currencies.primary }), ledger: Object.freeze({ ...currencies.ledger }) }) }),
    headers, decimals, includeHidden });
}

/** @param left - Previous rule. @param right - Candidate rule. @returns Whether the rules describe the same matching. */
export function sameWorkbookReconciliationRule(left: WorkbookReconciliationRule | undefined, right: WorkbookReconciliationRule | undefined): boolean {
  if (left === right) return true;
  if (!left || !right) return false;
  /** @param a - Previous field. @param b - Candidate field. @returns Whether the bindings agree. */
  function sameField(a: WorkbookReconciliationField | undefined, b: WorkbookReconciliationField | undefined): boolean {
    return a?.offset === b?.offset && a?.title === b?.title;
  }
  return left.headers === right.headers && left.decimals === right.decimals && left.includeHidden === right.includeHidden
    && sameField(left.primaryKey, right.primaryKey) && sameField(left.primaryAmount, right.primaryAmount)
    && sameField(left.ledgerId, right.ledgerId) && sameField(left.ledgerKey, right.ledgerKey) && sameField(left.ledgerAmount, right.ledgerAmount)
    && sameField(left.currencies?.primary, right.currencies?.primary) && sameField(left.currencies?.ledger, right.currencies?.ledger);
}

/** @param result - Calculated header value. @returns Its complete normalized text, or blank for an untitled field. */
export function workbookReconciliationTitle(result: WorkbookCellResult): string {
  return result.status === "value" && typeof result.value === "string" ? result.value.trim() : "";
}

/** @param field - Saved binding. @param titles - Titles in the new source's column order.
 * @returns A unique column offset. An ambiguous or missing title needs an explicit mapping. */
export function workbookReconciliationFieldOffset(field: WorkbookReconciliationField, titles: readonly string[]): number | undefined {
  if (!field.title) return field.offset < titles.length ? field.offset : undefined;
  const index = titles.indexOf(field.title);
  return index >= 0 && titles.lastIndexOf(field.title) === index ? index : undefined;
}

/** @param primary - Reviewed primary range. @param ledger - Reviewed ledger range. @param options - Confirmed mapping.
 * @param reader - Captured workbook data. @returns A reusable rule independent of either worksheet's coordinates. */
export function captureWorkbookReconciliationRule(primary: WorkbookRange, ledger: WorkbookRange, options: WorkbookReconciliationOptions,
  reader: WorkbookTableReader): WorkbookReconciliationRule {
  const { headers = 1, decimals = 2, includeHidden = true, currencies } = options;
  /** @param range - Source rectangle. @param letters - Validated selected column. @returns Its exact title or relative position. */
  function binding(range: WorkbookRange, letters: string): WorkbookReconciliationField {
    const column = parseWorkbookColumn(letters);
    const title = headers ? workbookReconciliationTitle(reader.result({ sheetId: range.sheetId, row: range.startRow + headers - 1, column })) : "";
    return { offset: column - range.startColumn, ...(title && { title }) };
  }
  return copyWorkbookReconciliationRule({ primaryKey: binding(primary, options.primaryKey), primaryAmount: binding(primary, options.primaryAmount),
    ledgerId: binding(ledger, options.ledgerId), ledgerKey: binding(ledger, options.ledgerKey), ledgerAmount: binding(ledger, options.ledgerAmount),
    ...(currencies && { currencies: { primary: binding(primary, currencies.primary), ledger: binding(ledger, currencies.ledger) } }),
    headers, decimals, includeHidden });
}

/** @param primary - Newly selected primary rectangle. @param ledger - Newly selected ledger rectangle.
 * @param request - Saved rule identity and destinations. @param reader - Current source data. @returns A complete ordinary reconciliation command. */
export function reuseWorkbookReconciliationRule(primary: WorkbookRange, ledger: WorkbookRange, request: WorkbookReconciliationReuseOptions,
  reader: WorkbookTableReader): WorkbookReconciliationOptions {
  const rule = reader.worksheets().find(sheet => sheet.id === request.ruleSheetId)?.reconciliationRule;
  if (!rule) throw new WorkbookError("invalid-input", "Choose a worksheet with a saved reconciliation rule.");
  const { headers, decimals, includeHidden, currencies } = rule;
  /** @param range - Selected source range. @returns Titles of its last header row in source column order. */
  function titles(range: WorkbookRange): readonly string[] {
    const row = range.startRow + headers - 1;
    if (row > range.endRow) throw new WorkbookError("invalid-input", "The saved rule's header rows exceed the selected source range.");
    return Array.from({ length: range.endColumn - range.startColumn + 1 }, (_, offset) => headers
      ? workbookReconciliationTitle(reader.result({ sheetId: range.sheetId, row, column: range.startColumn + offset })) : "");
  }
  const primaryTitles = titles(primary), ledgerTitles = titles(ledger);
  /** @param range - Source rectangle. @param headings - Titles in that rectangle. @param field - Saved binding.
   * @param role - Field needed for the report. @returns Its mapped absolute worksheet column. */
  function column(range: WorkbookRange, headings: readonly string[], field: WorkbookReconciliationField, role: string): string {
    const offset = workbookReconciliationFieldOffset(field, headings);
    if (offset === undefined) {
      throw new WorkbookError("invalid-input", `Choose the ${role} column in "${reader.sheetName(range.sheetId)}". The saved field has no unique match.`);
    }
    return formatWorkbookColumn(range.startColumn + offset);
  }
  return {
    ledger: request.ledger, name: request.name, detailName: request.detailName, headers, decimals, includeHidden,
    primaryKey: column(primary, primaryTitles, rule.primaryKey, "primary key"),
    primaryAmount: column(primary, primaryTitles, rule.primaryAmount, "expected amount"),
    ledgerId: column(ledger, ledgerTitles, rule.ledgerId, "transaction ID"),
    ledgerKey: column(ledger, ledgerTitles, rule.ledgerKey, "ledger key"),
    ledgerAmount: column(ledger, ledgerTitles, rule.ledgerAmount, "ledger amount"),
    ...(currencies && { currencies: { primary: column(primary, primaryTitles, currencies.primary, "primary currency"),
      ledger: column(ledger, ledgerTitles, currencies.ledger, "ledger currency") } })
  };
}
