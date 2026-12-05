import type { Element } from "@xmldom/xmldom";
import { formatWorkbookRange, parseWorkbookRange, type WorkbookDrawingSource, type WorkbookRange } from "@quirekit/workbook";
import { child } from "../opc/xml";

/** @param source - ChartML range formula. @param defaultSheetId - Owning sheet for unqualified ranges.
 * @param sheets - Sheet IDs by case-insensitive workbook name. @returns Resolved local A1 rectangle. */
export function readChartRange(source: string, defaultSheetId: string, sheets: ReadonlyMap<string, string>): WorkbookRange | null {
  const formula = source.trim().replace(/^=/u, "");
  const separator = formula.lastIndexOf("!");
  let sheetId = defaultSheetId;
  if (separator !== -1) {
    const qualifier = formula.slice(0, separator);
    if (/[\[\]]/u.test(qualifier)) return null;
    const quoted = /^'((?:[^']|'')+)'$/u.exec(qualifier);
    const name = quoted ? quoted[1]!.replaceAll("''", "'") : qualifier;
    const target = sheets.get(name.toLowerCase());
    if (!target) return null;
    sheetId = target;
  }
  try { return parseWorkbookRange(sheetId, formula.slice(separator + 1)); }
  catch { return null; }
}

/** @param series - Source series of the accepted plot. @param sheetId - Sheet owning the drawing.
 * @param sheets - Workbook sheet IDs by name. @returns Distinct local range bindings in series order. */
export function readChartSources(series: readonly Element[], sheetId: string, sheets: ReadonlyMap<string, string>): readonly WorkbookDrawingSource[] {
  const result: WorkbookDrawingSource[] = [];
  const seen = new Set<string>();
  for (const item of series) {
    for (const [key, role] of [["cat", "categories"], ["val", "values"], ["xVal", "x-values"], ["yVal", "values"]] as const) {
      const data = child(item, key);
      const reference = data && (child(data, "numRef") ?? child(data, "strRef"));
      const formula = reference && child(reference, "f")?.textContent;
      const range = formula && readChartRange(formula, sheetId, sheets);
      if (!range) continue;
      const identity = JSON.stringify([role, range.sheetId, formatWorkbookRange(range)]);
      if (seen.has(identity)) continue;
      seen.add(identity);
      result.push({ role, range });
    }
  }
  return result;
}
