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
  description: "Set this workbook to manual calculation to keep existing formula results while editing, or return to automatic calculation. In manual mode, recalculateBeforeSave controls whether saving as XLSX refreshes the results.",
  params: Type.Object({
    mode: Type.Union([Type.Literal("manual"), Type.Literal("automatic")]),
    recalculateBeforeSave: Type.Optional(Type.Boolean({
      description: "Only applies to manual mode. Defaults to true on entering manual mode. Omit to keep the current policy when already manual."
    }))
  }, { additionalProperties: false, examples: [{ mode: "manual", recalculateBeforeSave: false }, { mode: "automatic" }] }),
  /** @param context - Workbook draft. @param settings - Requested mode and optional save policy. */
  run(context, settings) { context.setCalculationSettings(settings); }
});

/** Sets the numeric precision used by the workbook's inputs and formula results. */
export const setWorkbookCalculationPrecision = defineWorkbookWholeCommand({
  target: "workbook", category: "Formulas", risk: "policy", requires: ["display-precision"],
  description: "Enable calculation at displayed precision. Number formats round stored numeric constants and formula results before downstream formulas use them. Turning this off restores the precision of formula results. Exact constants can be restored by undoing the edit.",
  params: Type.Object({
    precisionAsDisplayed: Type.Boolean({ description: "Use the base number format to round numerical inputs and formula results." })
  }, { additionalProperties: false, examples: [{ precisionAsDisplayed: true }] }),
  /** @param context - Workbook draft. @param settings - Requested numerical precision. */
  run(context, settings) { context.setCalculationSettings(settings); }
});
