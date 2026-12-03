import { WorkbookError } from "../../model/error";
import { isWorkbookDefinedName } from "../../formula/names/model";
import type { WorkbookValidationDefinition, WorkbookValidationMessage, WorkbookValidationSource } from "./types";
import { workbookProgressColor } from "./progress";
import { copyWorkbookValidationFormula } from "./evaluation/formula";
import { copyWorkbookValidationRangeSource } from "./reference";
import { isWorkbookTextValidationType } from "./text";

/** Excel's literal list limit, including comma separators. */
export const workbookValidationLiteralLimit = 255;
/** Native data-validation comparison operations. */
export const workbookValidationOperators = [
  "between", "notBetween", "equal", "notEqual", "lessThan", "lessThanOrEqual", "greaterThan", "greaterThanOrEqual"
] as const;
/** Portable scalar validation types. */
export const workbookValidationComparisonTypes = ["whole", "decimal", "date", "time", "textLength"] as const;
/** Error behaviors common to Excel and the workbench. */
export const workbookValidationLevels = ["stop", "warning", "information"] as const;

/** @param options - Authored prompt or error settings. @returns A detached message. */
function copyMessage(options: WorkbookValidationMessage): WorkbookValidationMessage {
  const { title, message, enabled } = options;
  if ((title !== undefined && (typeof title !== "string" || title.length > 32))
    || (message !== undefined && (typeof message !== "string" || message.length > 225))
    || (enabled !== undefined && typeof enabled !== "boolean")) {
    throw new WorkbookError("invalid-input", "Validation messages accept titles of up to 32 characters and messages of up to 225 characters.");
  }
  return Object.freeze({ ...(title && { title }), ...(message && { message }), ...(enabled === false && { enabled }) });
}

/** @param source - Proposed dropdown source. @param sheetId - Owning sheet. @returns Canonical list source. */
function copySource(source: WorkbookValidationSource, sheetId: string): WorkbookValidationSource {
  if (source?.kind === "broken") return Object.freeze({ kind: "broken" });
  if (source?.kind === "range") return copyWorkbookValidationRangeSource(source, sheetId);
  if (source?.kind === "name") {
    const { name, scopeSheetId } = source;
    if (!isWorkbookDefinedName(name) || scopeSheetId !== undefined && (typeof scopeSheetId !== "string" || !scopeSheetId.trim())) {
      throw new WorkbookError("invalid-input", "Choose a valid defined name for the dropdown source.");
    }
    return Object.freeze({ kind: "name", name, ...(scopeSheetId && { scopeSheetId }) });
  }
  const values = source?.kind === "options" && Array.isArray(source.values) ? [...source.values] : [];
  if (!values.length
    || values.some(value => typeof value !== "string" || value === "" || /[,"\u0000-\u0008\u000a-\u001f\ufffe\uffff\p{Surrogate}]/u.test(value))
    || values.join(",").length > workbookValidationLiteralLimit) {
    throw new WorkbookError("invalid-input", "Enter nonempty list options without commas, quotes or line breaks, up to 255 characters in total. Use a cell range for longer lists.");
  }
  return Object.freeze({ kind: "options", values: Object.freeze(values) });
}

/** @param definition - Rule from an edit or snapshot. @param sheetId - Owning worksheet. @returns Validated, immutable rule settings. */
export function copyWorkbookValidationDefinition(definition: WorkbookValidationDefinition, sheetId: string): WorkbookValidationDefinition {
  const { type, allowBlank, prompt, alert } = definition;
  if ((allowBlank !== undefined && typeof allowBlank !== "boolean") || (alert && !workbookValidationLevels.includes(alert.level))) {
    throw new WorkbookError("invalid-input", "Choose valid blank handling and an available validation alert style.");
  }
  const common = {
    ...(allowBlank && { allowBlank }),
    ...(prompt && { prompt: copyMessage(prompt) }),
    ...(alert && { alert: Object.freeze({ level: alert.level, ...copyMessage(alert) }) })
  };
  if (type === "any") return Object.freeze({ type, ...common });
  if (type === "custom") return Object.freeze({ type, formula: copyWorkbookValidationFormula(definition.formula), ...common });
  if (type === "image" || isWorkbookTextValidationType(type)) {
    return Object.freeze({ type, ...common, allowBlank: allowBlank ?? true,
      alert: common.alert ?? Object.freeze({ level: "stop" as const }) });
  }
  if (type === "progress") {
    const color = definition.color ?? workbookProgressColor;
    if (typeof color !== "string" || !/^#[\da-f]{6}$/iu.test(color)) throw new WorkbookError("invalid-input", "Choose an opaque RGB color for progress bars.");
    return Object.freeze({ type, color: color.toUpperCase(), ...common, allowBlank: allowBlank ?? true,
      alert: common.alert ?? Object.freeze({ level: "stop" as const }) });
  }
  if (type === "list") {
    const { dropdown, multiple, optionColors } = definition;
    if (dropdown !== undefined && typeof dropdown !== "boolean" || multiple !== undefined && typeof multiple !== "boolean") {
      throw new WorkbookError("invalid-input", "Choose whether to show the dropdown and allow multiple selections.");
    }
    const source = copySource(definition.source, sheetId);
    let colors: readonly (string | null)[] | undefined;
    if (optionColors !== undefined) {
      if (!Array.isArray(optionColors) || optionColors.length > (source.kind === "options" ? source.values.length : 0)
        || [...optionColors].some(color => color !== null && (typeof color !== "string" || !/^#[\da-f]{6}$/iu.test(color)))) {
        throw new WorkbookError("invalid-input", "Use one opaque RGB color or null per literal option. Use an empty array for automatic colors.");
      }
      const entries = optionColors.map(color => color?.toUpperCase() ?? null);
      while (entries.length && entries.at(-1) === null) entries.pop();
      colors = Object.freeze(entries);
    }
    return Object.freeze({ type, source, ...common, ...(dropdown === false && { dropdown }),
      ...(multiple && { multiple }), ...(colors && { optionColors: colors }) });
  }
  if (!("operator" in definition) || !workbookValidationComparisonTypes.includes(definition.type)) throw new WorkbookError("invalid-input", "This validation type is unavailable.");
  const { operator, first, second } = definition;
  const pair = operator === "between" || operator === "notBetween";
  if (!workbookValidationOperators.includes(operator) || !Number.isFinite(first)
    || (pair && (typeof second !== "number" || !Number.isFinite(second) || second < first))) {
    throw new WorkbookError("invalid-input", "Choose a comparison and supply valid bounds in ascending order.");
  }
  return Object.freeze({ type: definition.type, operator, first, ...(pair && { second }), ...common });
}
