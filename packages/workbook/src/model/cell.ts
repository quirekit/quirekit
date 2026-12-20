import { copyWorkbookFormulaResult, sameWorkbookCachedFormulaResult } from "../formula/results/cache";
import { workbookSavedFormulaKind } from "../formula/results/imported";
import type { WorkbookCachedFormulaResult } from "../formula/results/types";
import { usesWorkbookExternalAiFunction } from "../formula/tokens";
import { copyWorkbookImageCell } from "../presentation/image/asset";
import { WorkbookError } from "./error";
import { copyWorkbookTextRuns, sameWorkbookTextRuns } from "./text";
import type { WorkbookCell, WorkbookCellResult, WorkbookSpreadsheetErrorCode } from "./types";

/** Native error codes allowed for stored worksheet values. */
export const workbookSpreadsheetErrorCodes = ["#NULL!", "#DIV/0!", "#VALUE!", "#REF!", "#NAME?", "#NUM!", "#N/A"] as const satisfies readonly WorkbookSpreadsheetErrorCode[];

/** @param code - Candidate literal error. @returns Whether the standard error can be stored. */
export function isWorkbookSpreadsheetErrorCode(code: string): code is WorkbookSpreadsheetErrorCode {
  return (workbookSpreadsheetErrorCodes as readonly string[]).includes(code);
}

/** Maximum length of an authored worksheet text value. */
export const workbookCellTextLimit = 32_767;

/** @param formula - Authored expression.
 * @param result - Imported scalar or error, before copying an input or attaching its proof.
 * @returns Whether this function family can use this type of result. */
export function isWorkbookSavedFormulaResult(formula: string, result: WorkbookCachedFormulaResult):
  result is Exclude<WorkbookCachedFormulaResult, { readonly status: "unavailable" }> {
  const family = workbookSavedFormulaKind(formula);
  if (!family) return false;
  if (result?.status === "error") return isWorkbookSpreadsheetErrorCode(result.code);
  return result?.status === "value" && (family === "language"
    ? typeof result.value === "string" && result.value.length <= workbookCellTextLimit : Number.isFinite(result.value));
}

/**
 * Validates a cell's serializable value and detaches it from caller-owned input.
 * @param input - Cell content.
 * @returns Immutable copy safe to share with readers and history.
 */
export function copyWorkbookCell(input: WorkbookCell): WorkbookCell {
  if (input.kind === "value") {
    const { value } = input;
    if (typeof value === "string" && value.length <= workbookCellTextLimit) {
      const textRuns = copyWorkbookTextRuns(value, input.textRuns);
      return Object.freeze({ kind: "value", value, ...(textRuns && { textRuns }) });
    }
    if (input.textRuns === undefined && (typeof value === "number" && Number.isFinite(value) || typeof value === "boolean")) {
      return Object.freeze({ kind: "value", value: Object.is(value, -0) ? 0 : value });
    }
  }
  if (input.kind === "formula" && typeof input.formula === "string"
    && input.formula.startsWith("=") && input.formula.length > 1 && input.formula.length <= 8192) {
    const { formula, externalResult, savedCalculation } = input;
    if (savedCalculation !== undefined) {
      if (externalResult || !savedCalculation || !isWorkbookSavedFormulaResult(formula, savedCalculation.result)
        || typeof savedCalculation.source !== "string" || !/^[a-f0-9]{64}$/u.test(savedCalculation.source)) {
        throw new WorkbookError("invalid-input", "A saved calculation requires a compatible scalar or worksheet error and a source digest.");
      }
      const { result, source } = savedCalculation;
      const scalar = result.status === "error" ? { status: "error", code: result.code } as const : { status: "value", value: result.value } as const;
      return Object.freeze({ kind: "formula", formula, savedCalculation: Object.freeze({ result: Object.freeze(scalar), source }) });
    }
    if (externalResult === undefined) return Object.freeze({ kind: "formula", formula });
    const saved = copyWorkbookFormulaResult(externalResult);
    if (saved.status === "unavailable" || !usesWorkbookExternalAiFunction(formula)) {
      throw new WorkbookError("invalid-input", "A saved external result requires a supported AI formula and a scalar value or error.");
    }
    return Object.freeze({ kind: "formula", formula, externalResult: saved });
  }
  if (input.kind === "image") return copyWorkbookImageCell(input);
  if (input.kind === "error" && isWorkbookSpreadsheetErrorCode(input.code)) return Object.freeze({ kind: "error", code: input.code });
  throw new WorkbookError("invalid-input", "Use a finite number, boolean, text up to 32767 characters, a formula beginning with =, a registered image, or a standard worksheet error.");
}

/**
 * @param first - Current input.
 * @param second - Next input.
 * @returns Whether both inputs give calculation and validation the same value.
 */
export function sameWorkbookInputValue(first: WorkbookCell | null, second: WorkbookCell | null): boolean {
  if (first === second) return true;
  if (first?.kind === "image") return second?.kind === "image" && first.assetId === second.assetId;
  if (first?.kind === "value") return second?.kind === "value" && first.value === second.value;
  if (first?.kind === "error") return second?.kind === "error" && first.code === second.code;
  if (first?.kind !== "formula" || second?.kind !== "formula" || first.formula !== second.formula) return false;
  const left = first.savedCalculation, right = second.savedCalculation;
  if (left !== right && (!left || !right || left.source !== right.source || !sameWorkbookCachedFormulaResult(left.result, right.result))) return false;
  const a = first.externalResult, b = second.externalResult;
  return a === b || Boolean(a && b && sameWorkbookCachedFormulaResult(a, b));
}

/** @param first - Current input. @param second - Next input. @returns Whether authored content and character formatting match. */
export function sameWorkbookCell(first: WorkbookCell | null, second: WorkbookCell | null): boolean {
  return sameWorkbookInputValue(first, second)
    && (first?.kind !== "value" || second?.kind === "value" && sameWorkbookTextRuns(first.textRuns, second.textRuns))
    && (first?.kind !== "image" || second?.kind === "image" && first.alt === second.alt);
}

/** @param input - Authored cell or empty location. @returns Stored scalar or native error. Formulas need the calculation runtime. */
export function workbookLiteralResult(input: WorkbookCell | null): WorkbookCellResult {
  if (input?.kind === "image") return { status: "error", code: "#VALUE!" };
  if (input?.kind === "error") return { status: "error", code: input.code };
  if (input?.kind === "formula") return { status: "unavailable" };
  return { status: "value", value: input?.value ?? null };
}
