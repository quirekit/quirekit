import { isWorkbookWorksheetVisible, validateWorkbookRange, WorkbookError, workbookRows, type WorkbookAddress, type WorkbookRange, type WorkbookSession } from "@quirekit/workbook";
import type { WorkbookCollectionBinding, WorkbookCollectionDraft, WorkbookCollectionField, WorkbookCollectionFieldOptions } from "./types";

/** Limit for rooms accepting individual column values in one submission. */
export const workbookCollectionFieldLimit = 16;
/** Maximum number of published options per single-choice field. */
export const workbookCollectionChoiceLimit = 20;

/** @param book - Confirmed header source. @param draft - Owner inputs for publication. @param sequence - Verified room position.
 * @returns Native column binding and the public form derived from the header. */
export function describeWorkbookCollection(book: WorkbookSession, draft: WorkbookCollectionDraft, sequence: number): WorkbookCollectionBinding {
  if (!draft?.header) throw invalidHeader();
  const { sheetId, startRow, endRow, startColumn, endColumn } = draft.header;
  const header = { sheetId, startRow, endRow, startColumn, endColumn };
  const labels = readWorkbookCollectionHeadings(book, header);
  if (!Array.isArray(draft.fields) || draft.fields.length !== labels.length) throw invalidHeader();
  const title = cleanLabel(draft.title, 100);
  if (!title) throw new WorkbookError("invalid-input", "请填写 100 字以内的收集表标题。");
  const fields = draft.fields.map((options: WorkbookCollectionFieldOptions, index): WorkbookCollectionField => {
    const label = labels[index]!;
    if (!options || typeof options.required !== "boolean" || !["text", "number", "date", "choice"].includes(options.kind)) {
      throw new WorkbookError("invalid-input", "请选择支持的收集字段类型。");
    }
    const { kind, required } = options;
    if (kind !== "choice") return { label, kind, required };
    const choices = Array.isArray(options.choices) && options.choices.length <= workbookCollectionChoiceLimit
      ? options.choices.map(value => cleanLabel(value, 80)) : [];
    if (!choices.length || !choices.every((choice): choice is string => choice !== undefined) || new Set(choices).size !== choices.length) {
      throw new WorkbookError("invalid-input", `「${label}」需要 1 至 20 个不同的选项。`);
    }
    return { label, kind, required, choices };
  });
  return { sequence, header, title, fields };
}

/** @param book - Owner's confirmed worksheet. @param header - Selected heading row. @returns Valid public question labels in column order. */
export function readWorkbookCollectionHeadings(book: WorkbookSession, header: WorkbookRange): readonly string[] {
  validateWorkbookRange(header);
  const { sheetId, startRow, endRow, startColumn, endColumn } = header;
  const sheet = book.worksheets().find(item => item.id === sheetId);
  if (!sheet || !isWorkbookWorksheetVisible(sheet) || sheet.dashboard || startRow !== endRow || startRow >= workbookRows - 1
    || endColumn - startColumn + 1 > workbookCollectionFieldLimit || book.mergedRanges(sheetId, header).length) throw invalidHeader();
  const labels: string[] = [];
  const used = new Set<string>();
  for (let column = startColumn; column <= endColumn; column++) {
    const address = { sheetId, row: startRow, column };
    const label = workbookCollectionHeaderLabel(book, address);
    if (!label || used.has(label.toUpperCase()) || book.structuredTableAt(address)) throw invalidHeader();
    used.add(label.toUpperCase());
    labels.push(label);
  }
  return labels;
}

/** @param book - Workbook used for the current check. @param address - Current mapped header cell. @returns Its business label. */
export function workbookCollectionHeaderLabel(book: WorkbookSession, address: WorkbookAddress): string | undefined {
  const input = book.readCell(address).input;
  return input?.kind === "value" ? cleanLabel(input.value, 80) : undefined;
}

/** @param input - Untrusted display text. @param cap - Maximum characters. @returns Canonical non-empty label. */
function cleanLabel(input: unknown, cap: number): string | undefined {
  const label = typeof input === "string" ? input.trim() : "";
  return label && label.length <= cap && !/[\u0000-\u001f\u007f]/u.test(label) ? label : undefined;
}

/** @returns A mismatch that directs the owner to a single row of usable headers. */
function invalidHeader(): WorkbookError {
  return new WorkbookError("invalid-input", "请选择一行普通区域的表头，最多 16 列。每列名称须为不同的非空文本。");
}
