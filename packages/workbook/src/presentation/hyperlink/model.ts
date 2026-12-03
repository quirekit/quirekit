import { workbookTextValidationHref } from "../../data/validation/text";
import { WorkbookError } from "../../model/error";
import { workbookCellTextLimit } from "../../model/cell";
import { validateWorkbookRange } from "../../model/range";
import type { WorkbookHyperlink, WorkbookStoredHyperlink } from "./types";

/** Worksheet limit for authored hyperlink placements. */
export const workbookHyperlinkLimit = 65_530;

/** Maximum length of an external destination supplied by a caller. */
export const workbookHyperlinkHrefLimit = 2048;

/** @param value - External destination supplied as text. @returns A normalized web or email URI. */
export function normalizeWorkbookHyperlinkHref(value: string): string | undefined {
  if (typeof value !== "string") return;
  const href = value.trim();
  if (!href || href.length > workbookHyperlinkHrefLimit || /[\p{White_Space}\u0000-\u001F\u007F\\]/u.test(href)) return;
  if (/^mailto:/iu.test(href)) {
    try {
      const uri = new URL(href);
      const mailbox = workbookTextValidationHref("email", decodeURIComponent(uri.pathname));
      if (!mailbox || uri.hash) return;
      for (const [name, text] of uri.searchParams) {
        if (name === "subject" && !/[\r\n\u0000]/u.test(text)) continue;
        if (name === "body" && !text.includes("\u0000")) continue;
        return;
      }
      return mailbox + uri.search;
    } catch { return; }
  }
  if (/^https?:\/\//iu.test(href)) {
    if (/^https?:\/\/\//iu.test(href)) return;
    try {
      const url = new URL(href);
      if (url.username || url.password || url.href.length > workbookHyperlinkHrefLimit) return;
      return url.href;
    } catch { return; }
  }
  return workbookTextValidationHref("email", href) ?? workbookTextValidationHref("url", href);
}

/** @param source - Link from a command, checkpoint or replay. @returns A validated immutable copy. */
export function copyWorkbookHyperlink(source: WorkbookHyperlink): WorkbookHyperlink {
  const { target, display, tooltip } = source;
  if ([display, tooltip].some(text => text !== undefined && (typeof text !== "string" || text.length > workbookCellTextLimit))) {
    throw new WorkbookError("invalid-input", "Use shorter text for the hyperlink label or tooltip.");
  }
  const attributes = { ...(display !== undefined && { display }), ...(tooltip !== undefined && { tooltip }) };
  if (target.kind === "external") {
    const href = normalizeWorkbookHyperlinkHref(target.href);
    if (!href) throw new WorkbookError("invalid-input", "Enter a valid HTTP, HTTPS or mailto destination.");
    return Object.freeze({ target: Object.freeze({ kind: "external" as const, href }), ...attributes });
  }
  if (target.kind === "worksheet") {
    const { sheetId, startRow, endRow, startColumn, endColumn } = target.range;
    const range = Object.freeze({ sheetId, startRow, endRow, startColumn, endColumn });
    validateWorkbookRange(range);
    return Object.freeze({ target: Object.freeze({ kind: "worksheet" as const, range }), ...attributes });
  }
  if (target.kind === "definedName" && typeof target.nameId === "string" && target.nameId.trim() && target.nameId.length <= 255) {
    return Object.freeze({ target: Object.freeze({ kind: "definedName" as const, nameId: target.nameId }), ...attributes });
  }
  throw new WorkbookError("invalid-input", "Choose a workbook range, a defined name, or an external hyperlink.");
}

/** @param left - Current descriptor. @param right - Proposed descriptor. @returns Whether their destinations and metadata match. */
export function sameWorkbookHyperlink(left: WorkbookHyperlink | null, right: WorkbookHyperlink | null): boolean {
  if (left === right) return true;
  if (!left || !right || left.display !== right.display || left.tooltip !== right.tooltip) return false;
  const a = left.target, b = right.target;
  if (a.kind === "external") return b.kind === "external" && a.href === b.href;
  if (a.kind === "definedName") return b.kind === "definedName" && a.nameId === b.nameId;
  return b.kind === "worksheet" && a.range.sheetId === b.range.sheetId && a.range.startRow === b.range.startRow
    && a.range.endRow === b.range.endRow && a.range.startColumn === b.range.startColumn && a.range.endColumn === b.range.endColumn;
}

/** @param before - Baseline worksheet links. @param after - Proposed links in the same coordinate order.
 * @returns Whether the authored placements match. */
export function sameWorkbookHyperlinks(before: readonly WorkbookStoredHyperlink[] = [], after: readonly WorkbookStoredHyperlink[] = []): boolean {
  return before === after || before.length === after.length && before.every(({ row, column, hyperlink }, index) => {
    const next = after[index]!;
    return row === next.row && column === next.column && sameWorkbookHyperlink(hyperlink, next.hyperlink);
  });
}
