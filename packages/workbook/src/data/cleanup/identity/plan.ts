import { workbookDateSerial } from "../../../model/date";
import { WorkbookError } from "../../../model/error";
import { validateWorkbookRange } from "../../../model/range";
import type { WorkbookAddress, WorkbookRange } from "../../../model/types";
import { parseWorkbookCitizenIdentity, parseWorkbookCivilDate } from "../../validation/identity";
import { matchesWorkbookTextValidation } from "../../validation/text";
import type { WorkbookCivilDate } from "../../validation/types";
import type { WorkbookCitizenIdExtractionOptions, WorkbookCleanupPlan, WorkbookCleanupReader, WorkbookCleanupWrite,
  WorkbookNumberAuditKind, WorkbookCitizenIdExtractionPreview } from "../types";
import { workbookDivisionNames } from "./divisions";

const auditFills = { highlightInvalidMobileNumbers: "#d6e7cb", highlightInvalidCitizenIds: "#e5d7f5" } as const;
const sampleLimit = 8;

/** @param value - Literal or calculated value. @returns Whether the mainland mobile number has a supported written format. */
function validMobile(value: unknown): boolean {
  const text = typeof value === "number" && Number.isSafeInteger(value) ? String(value) : value;
  if (typeof text !== "string" || text.trim() !== text) return false;
  const normalized = text.replace(/^\+86[ -](?=1)/u, "+86");
  const grouped = /^(?:\+86)?1[3-9]\d([ -])\d{4}\1\d{4}$/u;
  return matchesWorkbookTextValidation("mobile", normalized) || grouped.test(normalized);
}

/** @param address - Position in the source. @param reader - Current authoritative worksheet data.
 * @returns Nonblank resolved data, including formula errors that fail number validation. */
function numberResult(address: WorkbookAddress, reader: WorkbookCleanupReader) {
  if (reader.covered?.(address) || reader.input(address)?.kind === "image") return;
  const result = reader.result(address);
  if (result.status === "error") return result;
  if (result.status !== "value") throw new WorkbookError("calculation-unavailable", "Calculate the selected formulas before checking their number formats.");
  if (result.value !== null && result.value !== "") return result;
}

/** @param range - Bounded rectangular selection. @param kind - Number validation and fill preset.
 * @param reader - Current workbook. @returns Static fill writes and a sample containing only cell addresses. */
export function planWorkbookNumberAudit(range: WorkbookRange, kind: WorkbookNumberAuditKind, reader: WorkbookCleanupReader): WorkbookCleanupPlan {
  const background = auditFills[kind];
  const valid = kind === "highlightInvalidMobileNumbers" ? validMobile : parseWorkbookCitizenIdentity;
  const writes: WorkbookCleanupWrite[] = [], sample: WorkbookAddress[] = [];
  let invalidCells = 0;
  for (let row = range.startRow; row <= range.endRow; row++) {
    for (let column = range.startColumn; column <= range.endColumn; column++) {
      const address = { sheetId: range.sheetId, row, column };
      const result = numberResult(address, reader);
      if (!result || result.status === "value" && valid(result.value)) continue;
      invalidCells++;
      if (sample.length < sampleLimit) sample.push(address);
      if (reader.background?.(address)?.toLowerCase() === background) continue;
      writes.push({ address, input: reader.input(address), format: { background } });
    }
  }
  return { writes, preview: { kind, source: range, output: range, background, invalidCells, changedCells: writes.length, sample } };
}

/** @param date - Validated Gregorian date. @returns ISO calendar text. */
function dateText(date: WorkbookCivilDate): string {
  return [String(date.year).padStart(4, "0"), String(date.month).padStart(2, "0"), String(date.day).padStart(2, "0")].join("-");
}

/** @param birth - Date encoded in the ID. @param asOf - Review date. @returns Completed birthdays, or a negative number for a future birth. */
function ageOn(birth: WorkbookCivilDate, asOf: WorkbookCivilDate): number {
  const beforeBirthday = asOf.month < birth.month || asOf.month === birth.month && asOf.day < birth.day;
  return asOf.year - birth.year - Number(beforeBirthday);
}

/** @param range - Bounded source selection. @param options - Field and explicit age date.
 * @param reader - Workbook revision before its output column is inserted. @returns Exact values to write in the adjacent new column. */
export function planWorkbookCitizenIdExtraction(range: WorkbookRange, options: WorkbookCitizenIdExtractionOptions, reader: WorkbookCleanupReader): WorkbookCleanupPlan {
  if (range.startColumn !== range.endColumn) throw new WorkbookError("invalid-input", "Select one column of citizen ID numbers.");
  const column = range.endColumn + 1;
  const output = { ...range, startColumn: column, endColumn: column };
  validateWorkbookRange(output);
  const asOf = options.field === "age" ? parseWorkbookCivilDate(options.asOf) : undefined;
  if (options.field === "age" && !asOf) throw new WorkbookError("invalid-input", "Use a valid reference date for age.");
  const { sheetId } = range;
  const writes: WorkbookCleanupWrite[] = [], sample: WorkbookCitizenIdExtractionPreview["sample"][number][] = [];
  let invalidCells = 0, futureBirthDates = 0, unknownDivisions = 0;

  for (let row = range.startRow; row <= range.endRow; row++) {
    const result = numberResult({ sheetId, row, column: range.startColumn }, reader);
    if (!result) continue;
    const identity = result.status === "value" ? parseWorkbookCitizenIdentity(result.value) : undefined;
    if (!identity) { invalidCells++; continue; }
    let value: string | number, shown: string | number;
    let numberFormat: string | undefined;
    if (asOf) {
      value = ageOn(identity.birth, asOf);
      if (value < 0) { futureBirthDates++; continue; }
      shown = value;
    } else if (options.field === "birthDate") {
      const { year, month, day } = identity.birth;
      const serial = workbookDateSerial(year, month, day, reader.dateSystem);
      shown = dateText(identity.birth);
      value = Number.isFinite(serial) ? serial : shown;
      if (typeof value === "number") numberFormat = "yyyy-mm-dd";
    } else if (options.field === "division") {
      const name = workbookDivisionNames[identity.division];
      if (!name) unknownDivisions++;
      value = shown = name ?? identity.division;
    } else {
      value = shown = identity.sex;
    }

    // Only footprints crossing the insertion boundary can still occupy the new column.
    const address = { sheetId, row, column };
    const merges = reader.mergedRanges?.({ ...output, startRow: row, endRow: row });
    if (merges?.some(merge => merge.startColumn < column)) {
      throw new WorkbookError("command-unavailable", "The new column would place the result inside an existing merged cell.");
    }
    const spill = reader.spillRange?.(address);
    if (spill && spill.startColumn < column) {
      throw new WorkbookError("command-unavailable", "The new column would write into a dynamic array result.");
    }
    writes.push({ address, input: { kind: "value", value }, ...(numberFormat && { format: { numberFormat } }) });
    if (sample.length < sampleLimit) sample.push({ row, value: shown });
  }
  return { writes, preview: { kind: "extractCitizenIdInfo", field: options.field, source: range, output,
    ...(options.field === "age" && { asOf: options.asOf }), invalidCells, futureBirthDates, unknownDivisions, changedCells: writes.length, sample } };
}
