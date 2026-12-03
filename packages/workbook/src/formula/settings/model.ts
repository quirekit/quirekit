import { WorkbookError } from "../../model/error";
import type { WorkbookCalculationSettings } from "./types";

/** Maximum number of rounds supported by the workbook calculation contract. */
export const maximumWorkbookIterations = 32_767;

/** Settings for a workbook with no explicit calculation options. */
export const defaultWorkbookCalculationSettings: WorkbookCalculationSettings = Object.freeze({
  iterativeCalculation: false, maxIterations: 100, maxChange: 0.001
});

/** @param a - First complete setting. @param b - Second complete setting. @returns Whether the settings calculate the same model. */
export function sameWorkbookCalculationSettings(a: WorkbookCalculationSettings, b: WorkbookCalculationSettings): boolean {
  return (a.mode ?? "automatic") === (b.mode ?? "automatic")
    && a.iterativeCalculation === b.iterativeCalculation && a.maxIterations === b.maxIterations && a.maxChange === b.maxChange;
}

/** @param value - Complete settings from a checkpoint, edit, or journal. @returns Validated immutable settings. */
export function copyWorkbookCalculationSettings(value = defaultWorkbookCalculationSettings): WorkbookCalculationSettings {
  if (!value || typeof value.iterativeCalculation !== "boolean"
    || !Number.isInteger(value.maxIterations) || value.maxIterations < 1 || value.maxIterations > maximumWorkbookIterations
    || !Number.isFinite(value.maxChange) || value.maxChange <= 0) {
    throw new WorkbookError("invalid-input", "Use a boolean iteration setting, 1 to 32767 rounds, and a finite positive maximum change.");
  }
  if (value.mode !== undefined && value.mode !== "automatic" && value.mode !== "manual") {
    throw new WorkbookError("invalid-input", "Choose automatic or manual formula calculation.");
  }
  return sameWorkbookCalculationSettings(value, defaultWorkbookCalculationSettings)
    ? defaultWorkbookCalculationSettings : Object.freeze({
      iterativeCalculation: value.iterativeCalculation, maxIterations: value.maxIterations, maxChange: value.maxChange,
      ...(value.mode === "manual" && { mode: value.mode })
    });
}
