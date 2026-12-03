import { formatWorkbookColumn, indexWorkbookValidationRules, workbookTextValidationHref, type WorkbookSheet } from "@quirekit/workbook";
import type { XlsxTextColumnLink } from "./types";

/** Excel's native hyperlink limit per worksheet. */
const maximumLinks = 65_530;

/** @param sheet - Sparse saved worksheet. @returns Literal links in stored cell order within the native limit. */
export function xlsxTextColumnLinks(sheet: Pick<WorkbookSheet, "id" | "cells" | "validations">): readonly XlsxTextColumnLink[] {
  const rules = sheet.validations?.filter(rule => rule.definition.type === "email" || rule.definition.type === "url");
  if (!rules?.length) return [];
  const ruleAt = indexWorkbookValidationRules(rules);
  const links: XlsxTextColumnLink[] = [];
  for (const { row, column, input } of sheet.cells) {
    if (input.kind !== "value" || typeof input.value !== "string") continue;
    const type = ruleAt(sheet.id, row, column)?.type;
    if (type !== "email" && type !== "url") continue;
    const href = workbookTextValidationHref(type, input.value);
    if (href) links.push({ ref: formatWorkbookColumn(column) + (row + 1), display: input.value, type, href });
    if (links.length === maximumLinks) break;
  }
  return links;
}
