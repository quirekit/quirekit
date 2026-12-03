import { Type } from "typebox";
import { defineWorkbookWholeCommand } from "../../commands/definition";
import { maximumWorkbookIterations } from "./model";

/** Configures the iterative calculation used for intentional circular formulas. */
export const setWorkbookCalculation = defineWorkbookWholeCommand({
  target: "workbook", category: "Formulas", risk: "policy", requires: ["formula-iteration"],
  description: "Set the current workbook's iteration options for circular formulas. Omitted settings keep their current values. Defaults are disabled, 100 rounds and a maximum change of 0.001.",
  params: Type.Object({
    iterativeCalculation: Type.Optional(Type.Boolean({ description: "Enable or disable iteration for circular formulas." })),
    maxIterations: Type.Optional(Type.Integer({ minimum: 1, maximum: maximumWorkbookIterations, description: "Maximum iteration rounds." })),
    maxChange: Type.Optional(Type.Number({ exclusiveMinimum: 0, description: "Maximum absolute change for convergence." }))
  }, { minProperties: 1, additionalProperties: false, examples: [{ iterativeCalculation: true, maxIterations: 100, maxChange: 0.001 }] }),
  /** @param context - Workbook draft. @param settings - Options in this request. */
  run(context, settings) { context.setCalculationSettings(settings); }
});

/** Switches the workbook between immediate and explicitly requested calculation. */
export const setWorkbookCalculationMode = defineWorkbookWholeCommand({
  target: "workbook", category: "Formulas", risk: "policy", requires: ["calculation-mode"],
  description: "Set this workbook to manual calculation to keep formula results until recalculate, or switch to automatic to calculate the workbook and update results after edits.",
  params: Type.Object({
    mode: Type.Union([Type.Literal("manual"), Type.Literal("automatic")])
  }, { additionalProperties: false, examples: [{ mode: "manual" }, { mode: "automatic" }] }),
  /** @param context - Workbook draft. @param settings - Requested mode. */
  run(context, settings) { context.setCalculationSettings(settings); }
});
