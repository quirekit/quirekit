import { WorkbookError } from "../../../model/error";
import { renameWorkbookPivotReferences } from "./names";
import type { WorkbookPivotCalculatedField } from "./types";

/** Maximum number of native calculated definitions in one report. */
export const maximumWorkbookPivotCalculatedFields = 16;
/** Excel's character limit for a formula. */
export const maximumWorkbookPivotFormulaLength = 8192;

/** @param source - Source captions in column order. @param fields - Submitted formula definitions.
 * @returns Detached, uniquely named definitions in canonical order. */
export function copyWorkbookPivotCalculatedFields(source: readonly string[],
  fields: readonly WorkbookPivotCalculatedField[] | undefined): readonly WorkbookPivotCalculatedField[] {
  if (fields === undefined) return [];
  if (!Array.isArray(fields)) throw new WorkbookError("invalid-input", "计算字段定义需要列表。");
  if (!fields.length) return [];
  if (fields.length > maximumWorkbookPivotCalculatedFields) {
    throw new WorkbookError("resource-limit", "此透视表的计算字段数量已达上限。");
  }
  const used = new Set(source.map(name => name.toUpperCase()));
  return Object.freeze(fields.map(field => {
    if (typeof field?.name !== "string" || typeof field.formula !== "string") {
      throw new WorkbookError("invalid-input", "每个计算字段都需要名称和公式。");
    }
    const name = field.name.trim(), input = field.formula.trim();
    if (!name || name.length > 255 || /[\u0000-\u001f]/u.test(name) || used.has(name.toUpperCase())) {
      throw new WorkbookError("invalid-input", "请为计算字段输入不与源字段或其他计算字段重复的名称。");
    }
    const formula = input.startsWith("=") ? input : "=" + input;
    if (formula.length < 2 || formula.length > maximumWorkbookPivotFormulaLength || /[\u0000-\u001f]/u.test(formula)) {
      throw new WorkbookError("invalid-input", "计算字段「" + name + "」需要有效的单行公式。");
    }
    used.add(name.toUpperCase());
    return Object.freeze({ name, formula });
  }));
}

/** @param fields - Last published definitions. @param previous - Captured source captions.
 * @param next - Captions after refreshing the same source region.
 * @returns Formulas whose references follow the names of the same source columns. */
export function refreshWorkbookPivotCalculatedFields(fields: readonly WorkbookPivotCalculatedField[] | undefined,
  previous: readonly string[], next: readonly string[]): readonly WorkbookPivotCalculatedField[] | undefined {
  if (!fields?.length) return fields;
  const renamed = new Map(previous.flatMap((name, index) => name !== next[index] && next[index] !== undefined
    ? [[name.toUpperCase(), next[index]!] as const] : []));
  return renamed.size ? fields.map(field => ({ ...field, formula: renameWorkbookPivotReferences(field.formula, renamed) })) : fields;
}
