import { Type } from "typebox";
import { defineWorkbookCommand } from "../../commands/definition";
import type { WorkbookCommandCall } from "../../commands/types";
import { workbookCellTextLimit } from "../../model/cell";
import { WorkbookError } from "../../model/error";
import { parseWorkbookAiFormula } from "./recipe";
import type { WorkbookAiFormulaPlan } from "./types";

/** Publishes the result of an accepted, model-backed scalar calculation. */
export const applyAiFormulaResult = defineWorkbookCommand({
  description: "Publishes an AI function expression and its reviewed text result, creating it in a blank cell or refreshing the exact existing expression.",
  target: "range",
  category: "Formulas",
  hostOnly: true,
  params: Type.Object({
    formula: Type.String({ minLength: 2, maxLength: 8192 }),
    expectedFormula: Type.Union([Type.Null(), Type.String({ minLength: 2, maxLength: 8192 })]),
    result: Type.String({ maxLength: workbookCellTextLimit })
  }, { additionalProperties: false }),
  run({ target, get, set }, { formula, expectedFormula, result }) {
    const { startRow: row, startColumn: column } = target;
    if (row !== target.endRow || column !== target.endColumn || !parseWorkbookAiFormula(formula)) {
      throw new WorkbookError("invalid-input", "请选择单个结果格和可直接刷新的 AI 函数。");
    }
    const current = get(row, column);
    const matches = expectedFormula === null ? current === null
      : current?.kind === "formula" && current.formula === expectedFormula && formula === expectedFormula;
    if (!matches) throw new WorkbookError("operation-conflict", "结果格已经改变，请重新预览 AI 函数。");
    set(row, column, { kind: "formula", formula, externalResult: { status: "value", value: result } });
  }
});

/** @param plan - Exact workbook revision and write scopes. @param results - Evaluated text in plan order.
 * @returns Native commands for publishing all approved results in one edit. */
export function workbookAiFormulaCommands(plan: WorkbookAiFormulaPlan, results: readonly string[]): readonly WorkbookCommandCall[] {
  if (results.length !== plan.entries.length) throw new WorkbookError("invalid-input", "模型结果数量与计划不符。");
  return plan.entries.map(({ address: { sheetId, row, column }, formula, expectedFormula }, index) => ({
    name: "applyAiFormulaResult",
    target: { sheetId, startRow: row, endRow: row, startColumn: column, endColumn: column },
    params: { formula, expectedFormula, result: results[index] }
  }));
}
