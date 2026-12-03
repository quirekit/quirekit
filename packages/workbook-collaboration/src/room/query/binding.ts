import { isWorkbookWorksheetVisible, validateWorkbookRange, WorkbookError, type WorkbookAddress, type WorkbookRange, type WorkbookSession } from "@quirekit/workbook";
import type { WorkbookQueryBinding, WorkbookQueryColumn, WorkbookQueryDraft, WorkbookQueryLayout } from "./types";

/** Maximum scanned data rows in a single published query. */
export const workbookQueryRowLimit = 5000;
/** Maximum source columns selectable when publishing. */
export const workbookQueryColumnLimit = 16;
/** Maximum required conditions checked on each row. */
export const workbookQueryCriteriaLimit = 5;
/** Maximum characters in one submitted query value. */
export const workbookQueryAnswerLimit = 256;

/** @param book - Live workbook. @param range - Source including the first heading row. @returns Whether this is still an eligible source. */
export function workbookQuerySourceValid(book: WorkbookSession, range: WorkbookRange): boolean {
  const sheet = book.worksheets().find(({ id }) => id === range.sheetId);
  return Boolean(sheet && isWorkbookWorksheetVisible(sheet) && !sheet.dashboard
    && range.endRow > range.startRow && range.endRow - range.startRow <= workbookQueryRowLimit
    && book.mergedRanges(range.sheetId, range).length === 0);
}

/** @param book - Live workbook. @param address - Candidate heading. @returns Reviewed literal string when usable as a field. */
function headerLabel(book: WorkbookSession, address: WorkbookAddress): string | undefined {
  const input = book.readCell(address).input;
  const label = input?.kind === "value" && typeof input.value === "string" ? input.value.trim() : "";
  return label && label.length <= 80 && !/[\u0000-\u001f\u007f]/u.test(label) ? label : undefined;
}

/** @param book - Owner's current workbook. @param range - Reviewed source region. @returns Detached column choices for publishing. */
export function readWorkbookQueryColumns(book: WorkbookSession, range: WorkbookRange): readonly WorkbookQueryColumn[] {
  validateWorkbookRange(range);
  if (range.endColumn - range.startColumn + 1 > workbookQueryColumnLimit || !workbookQuerySourceValid(book, range)) {
    throw new WorkbookError("invalid-input", "请选择包含表头和数据的连续区域，最多 16 列、5000 条数据行，且没有合并单元格。");
  }
  const labels = new Set<string>(), columns: WorkbookQueryColumn[] = [];
  for (let column = range.startColumn; column <= range.endColumn; column++) {
    const label = headerLabel(book, { sheetId: range.sheetId, row: range.startRow, column });
    if (!label || labels.has(label.toUpperCase())) throw new WorkbookError("invalid-input", "每一列都需要不同的非空文本表头。");
    labels.add(label.toUpperCase());
    columns.push({ column, label });
  }
  return columns;
}

/** @param book - Confirmed workbook. @param draft - Reviewed source and columns. @param sequence - Current room position.
 * @returns Private persisted binding for this publication. */
export function describeWorkbookQuery(book: WorkbookSession, draft: WorkbookQueryDraft, sequence: number): WorkbookQueryBinding {
  if (!draft?.range || typeof draft.range.sheetId !== "string") throw new WorkbookError("invalid-input", "请选择数据区域。");
  const { sheetId, startRow, endRow, startColumn, endColumn } = draft.range;
  const range = { sheetId, startRow, endRow, startColumn, endColumn };
  const columns = readWorkbookQueryColumns(book, range);
  const title = typeof draft.title === "string" ? draft.title.trim() : "";
  if (!title || title.length > 100 || /[\u0000-\u001f\u007f]/u.test(title)) throw new WorkbookError("invalid-input", "请填写 100 字以内的查询标题。");
  const criteria = chooseColumns(columns, draft.criteria, workbookQueryCriteriaLimit);
  const results = chooseColumns(columns, draft.results, workbookQueryColumnLimit);
  const binding = { sequence, title, range, criteria, results };
  if (!workbookQueryColumnsMatch(book, binding)) throw new WorkbookError("invalid-input", "请将查询条件和返回字段设为可见列。");
  return binding;
}

/** @param columns - Validated source columns. @param chosen - Reviewed display or match fields. @param limit - Bound for this role.
 * @returns Ensured source fields in the requested order. */
function chooseColumns(columns: readonly WorkbookQueryColumn[], chosen: readonly number[], limit: number): WorkbookQueryColumn[] {
  if (!Array.isArray(chosen) || !chosen.length || chosen.length > limit || new Set(chosen).size !== chosen.length) {
    throw new WorkbookError("invalid-input", "请设置查询条件和显示结果的字段。");
  }
  const byColumn = new Map(columns.map(field => [field.column, field]));
  return chosen.map(column => {
    const field = byColumn.get(column);
    if (!field) throw new WorkbookError("invalid-input", "发布字段必须来自所选区域。");
    return field;
  });
}

/** @param book - Confirmed workbook. @param layout - Mapped publication. @returns Whether all reviewed headings and fields are visible and current. */
export function workbookQueryColumnsMatch(book: WorkbookSession, layout: WorkbookQueryLayout): boolean {
  const { sheetId, startRow: row } = layout.range;
  return [...layout.criteria, ...layout.results].every(({ column, label }) => {
    const address = { sheetId, row, column };
    return !book.isCellHidden(address) && headerLabel(book, address) === label;
  });
}
