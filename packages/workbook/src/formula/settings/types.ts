/** Policy for calculating changed workbook inputs. */
export type WorkbookCalculationMode = "automatic" | "manual";

/** Formula calculation options persisted with the workbook. */
export interface WorkbookCalculationSettings {
  /** Omission uses automatic calculation. */
  readonly mode?: WorkbookCalculationMode | undefined;
  /** Enables iterative evaluation of mutually dependent formulas. */
  readonly iterativeCalculation: boolean;
  /** Maximum rounds for one circular dependency group. */
  readonly maxIterations: number;
  /** Maximum absolute change for convergence of each numeric result. */
  readonly maxChange: number;
}

/** A reversible workbook-wide setting change. */
export interface WorkbookCalculationSettingsChange {
  /** Calculation options of the prior revision. */
  readonly before: WorkbookCalculationSettings;
  /** Calculation options to install with the new revision. */
  readonly after: WorkbookCalculationSettings;
}
