import type { WorkbookAddress, WorkbookCellResult, WorkbookRange, WorkbookValue } from "../../model/types";

/** Scalar operations offered by the workbook's configured model. */
export type WorkbookAiFunctionKind = "ask" | "classify" | "extract" | "sentiment" | "summarize" | "translate";

/** A direct worksheet reference as written in a formula. */
export interface WorkbookAiFormulaReference {
  /** Optional worksheet name. An omitted name means the formula's own worksheet. */
  readonly sheetName?: string | undefined;
  /** A1 address or rectangle including absolute markers when present. */
  readonly address: string;
}

/** A top-level AI function with directly resolvable arguments. */
export interface WorkbookAiFormulaCall {
  /** Operation to run with the configured model. */
  readonly fn: WorkbookAiFunctionKind;
  /** Cells supplying the data operand. */
  readonly source: WorkbookAiFormulaReference;
  /** Argument supplied as a literal or reference to a single parameter cell. */
  readonly argument: string | WorkbookAiFormulaReference;
}

/** New formulas for one confirmed range, or a refresh of selected formula cells. */
export type WorkbookAiFormulaRequest = {
  readonly mode: "create";
  readonly fn: WorkbookAiFunctionKind;
  readonly source: WorkbookRange;
  readonly destination: WorkbookRange;
  readonly parameter: string;
} | {
  readonly mode: "refresh";
  readonly selection: WorkbookRange;
};

/** The data and parameter needed to evaluate one scalar AI operation. */
export interface WorkbookAiFunctionInput {
  /** Function operation selected by the user or parsed from the formula. */
  readonly fn: WorkbookAiFunctionKind;
  /** The actual instruction, language, labels or character limit at this revision. */
  readonly parameter: string;
  /** Row-major typed values within the accepted operand range. */
  readonly values: readonly (readonly (WorkbookValue | null)[])[];
}

/** One scalar result, bound to exactly the inputs and output the user reviewed. */
export interface WorkbookAiFormulaEntry extends WorkbookAiFunctionInput {
  /** Target cell, using a stable sheet identity. */
  readonly address: WorkbookAddress;
  /** Data operand in workbook coordinates. */
  readonly source: WorkbookRange;
  /** Optional single cell providing the model parameter. */
  readonly parameterSource?: WorkbookRange | undefined;
  /** Exact spreadsheet expression to write. */
  readonly formula: string;
  /** Formula expected when refreshing, or null for an empty target. */
  readonly expectedFormula: string | null;
  /** Prior result for comparing changes during review. */
  readonly previous: WorkbookCellResult;
}

/** Captured calculation requests from a single workbook revision. */
export interface WorkbookAiFormulaPlan {
  /** Revision of the source values and existing formulas. */
  readonly revision: number;
  /** Ordered scalar results to generate and publish together. */
  readonly entries: readonly WorkbookAiFormulaEntry[];
}
