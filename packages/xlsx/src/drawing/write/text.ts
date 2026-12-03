import { formatWorkbookColumn, type WorkbookRange } from "@quirekit/workbook";

/** @param value - Untrusted cell, title, or reference text. @returns XML-safe text nodes or attribute content. */
export function chartXmlText(value: string): string {
  // Replace XML-excluded control characters while retaining all printable cell text.
  return Array.from(value, character => {
    const point = character.codePointAt(0)!;
    return point === 9 || point === 10 || point === 13 || (point >= 32 && point <= 0xd7ff)
      || (point >= 0xe000 && point <= 0xfffd) || point >= 0x10000 ? character : "�";
  }).join("").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/** @param range - Current stable worksheet rectangle. @param names - Visible names by sheet ID.
 * @returns Absolute SpreadsheetML chart reference, with quoted worksheet names. */
export function chartFormula(range: WorkbookRange, names: ReadonlyMap<string, string>): string {
  const sheet = names.get(range.sheetId);
  if (sheet === undefined) throw new Error("图表引用的工作表不存在。");
  const start = `$${formatWorkbookColumn(range.startColumn)}$${range.startRow + 1}`;
  const end = `$${formatWorkbookColumn(range.endColumn)}$${range.endRow + 1}`;
  return `'${sheet.replaceAll("'", "''")}'!${start}${end === start ? "" : ":" + end}`;
}

/** @param name - ChartML leaf tag name. @param value - Its native val attribute. @returns One serialized leaf. */
export function chartValue(name: string, value: string | number | boolean): string {
  return `<c:${name} val="${typeof value === "boolean" ? Number(value) : value}"/>`;
}
