import { copyWorkbookCell } from "../../model/cell";
import { WorkbookError } from "../../model/error";
import { parseWorkbookRange, validateWorkbookRange, workbookColumns, workbookRangeSize, workbookRows } from "../../model/range";
import type { WorkbookRange } from "../../model/types";
import type { WorkbookWorksheetIdentity } from "../../structure/types";
import type { WorkbookDefinedName, WorkbookDefinedNameChange, WorkbookDefinedNameTarget } from "./types";

/** Upper bound on user and imported definitions in one workbook. */
export const workbookDefinedNameLimit = 4096;

/** @param names - Current definitions. @param project - New coordinates, or null when no part of the reference survives.
 * @returns Definitions retaining identity, local scope and notation even if the data changes worksheets. */
export function mapWorkbookNamedRanges(names: readonly WorkbookDefinedName[],
  project: (target: Extract<WorkbookDefinedNameTarget, { kind: "range" }>) => WorkbookRange | null): readonly WorkbookDefinedName[] {
  return names.map(name => {
    const { target } = name;
    if (target.kind !== "range") return name;
    const range = project(target);
    if (range === target.range) return name;
    return { ...name, target: range ? { ...target, range } : { kind: "error" } };
  });
}

/** @param name - Authored spelling. @returns A name that cannot be confused with a cell or an Excel reserved identifier. */
export function isWorkbookDefinedName(name: string): boolean {
  if (typeof name !== "string" || !/^[\p{L}_\\][\p{L}\p{M}\p{N}_.\\]{0,254}$/u.test(name)
    || /^(?:R(?:\d+C\d+)?|C|TRUE|FALSE|_xlnm\..*|_xlfn\..*|_xlws\..*|_xlpm\..*)$/iu.test(name)) return false;
  if (!/^[A-Z]{1,3}[1-9]\d{0,6}$/iu.test(name)) return true;
  try { parseWorkbookRange("check", name); return false; }
  catch { return true; }
}

/** @param target - Authored value or reference. @param sheets - Live worksheet identities. @returns Detached canonical target. */
function copyTarget(target: WorkbookDefinedNameTarget, sheets: ReadonlySet<string>): WorkbookDefinedNameTarget {
  if (target.kind === "value") {
    const cell = copyWorkbookCell({ kind: "value", value: target.value });
    if (cell.kind !== "value") throw invalidName();
    return Object.freeze({ kind: "value", value: cell.value });
  }
  if (target.kind === "error") return Object.freeze({ kind: "error" });
  if (target.kind !== "range") throw invalidName();
  const { range, wholeAxis, spill } = target;
  validateWorkbookRange(range);
  if (!sheets.has(range.sheetId)
    || wholeAxis === "row" && (range.startColumn !== 0 || range.endColumn !== workbookColumns - 1)
    || wholeAxis === "column" && (range.startRow !== 0 || range.endRow !== workbookRows - 1)
    || wholeAxis !== undefined && wholeAxis !== "row" && wholeAxis !== "column"
    || spill !== undefined && (spill !== true || wholeAxis !== undefined || workbookRangeSize(range) !== 1)) throw invalidName();
  return Object.freeze({ kind: "range", range: Object.freeze({ ...range }), ...(wholeAxis && { wholeAxis }), ...(spill && { spill }) });
}

/** @returns Shape or ownership error for a workbook definition. */
function invalidName(): WorkbookError {
  return new WorkbookError("invalid-input", "Use a valid name, an absolute range or a scalar, and a worksheet in this workbook.");
}

/** @param value - Input definition. @param sheets - Live worksheets. @returns A stable detached definition. */
export function copyWorkbookDefinedName(value: WorkbookDefinedName, sheets: ReadonlySet<string>): WorkbookDefinedName {
  const { id, name, scopeSheetId, comment, hidden } = value;
  if (typeof id !== "string" || !id.trim() || id.length > 255 || !isWorkbookDefinedName(name)
    || scopeSheetId !== undefined && !sheets.has(scopeSheetId)
    || comment !== undefined && (typeof comment !== "string" || comment.length > 255 || /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/u.test(comment))
    || hidden !== undefined && typeof hidden !== "boolean") throw invalidName();
  return Object.freeze({ id, name, ...(scopeSheetId && { scopeSheetId }), target: copyTarget(value.target, sheets),
    ...(comment && { comment }), ...(hidden && { hidden }) });
}

/** @param names - Authored definitions. @param directory - Their final owning sheets. @returns Checked catalog in stable order. */
export function copyWorkbookDefinedNames(names: readonly WorkbookDefinedName[], directory: readonly WorkbookWorksheetIdentity[]): readonly WorkbookDefinedName[] {
  if (names.length > workbookDefinedNameLimit) throw new WorkbookError("resource-limit", "This workbook has too many defined names.");
  const sheets = new Set(directory.map(({ id }) => id));
  const ids = new Set<string>();
  const scopes = new Map<string | undefined, Set<string>>();
  const result: WorkbookDefinedName[] = [];
  for (const entry of names) {
    const name = copyWorkbookDefinedName(entry, sheets);
    const inScope = scopes.get(name.scopeSheetId) ?? new Set();
    const spelling = name.name.toUpperCase();
    if (ids.has(name.id) || inScope.has(spelling)) {
      throw new WorkbookError("invalid-input", "A name in this scope or the same identity already exists.");
    }
    ids.add(name.id);
    inScope.add(spelling);
    scopes.set(name.scopeSheetId, inScope);
    result.push(name);
  }
  return Object.freeze(result);
}

/** @param before - Published or planned definition. @param after - Proposed state. @returns Exact semantic equality. */
export function sameWorkbookDefinedName(before: WorkbookDefinedName | null, after: WorkbookDefinedName | null): boolean {
  return before === after || JSON.stringify(before) === JSON.stringify(after);
}

/** @param current - Published names. @param changes - Exact prepared or journaled changes.
 * @param directory - Final sheets. @returns Validated next catalog or a conflict before any state is written. */
export function stageWorkbookDefinedNames(current: readonly WorkbookDefinedName[], changes: readonly WorkbookDefinedNameChange[],
  directory: readonly WorkbookWorksheetIdentity[]): readonly WorkbookDefinedName[] {
  const next = new Map(current.map(name => [name.id, name]));
  const seen = new Set<string>();
  for (const { id, before, after } of changes) {
    if (seen.has(id) || !sameWorkbookDefinedName(next.get(id) ?? null, before) || after && after.id !== id) {
      throw new WorkbookError("operation-conflict", "A defined name was changed by another edit.");
    }
    if (after) next.set(id, after);
    else next.delete(id);
    seen.add(id);
  }
  return copyWorkbookDefinedNames([...next.values()], directory);
}
