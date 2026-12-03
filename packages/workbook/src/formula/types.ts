import type { WorkbookAddress, WorkbookRange } from "../model/types";

/** An expression tested in the scope and position of a real worksheet cell. */
export interface WorkbookFormulaProbe {
  /** Candidate cell whose coordinates and worksheet scope the expression observes. */
  readonly address: WorkbookAddress;
  /** Formula already expressed for this address. */
  readonly formula: string;
}

/** A calculation-dependent operation with no writes before its probes finish. */
export interface WorkbookFormulaPlan<Result> {
  /** Formula predicates to evaluate at the same workbook checkpoint. */
  readonly probes: readonly WorkbookFormulaProbe[];
  /** @param matches - Exactly one truth value per probe, in order. @returns The resolved operation. */
  complete(matches: readonly boolean[]): Result;
}

/** Direction of one step in the workbook's formula dependency graph. */
export type WorkbookFormulaTraceDirection = "precedents" | "dependents";

/** Controls a read of direct formula relationships. */
export interface WorkbookFormulaTraceOptions {
  /** Precedents use one formula cell. Dependents use an input cell or rectangle. */
  readonly direction: WorkbookFormulaTraceDirection;
  /** Require this revision, for example when continuing a page. */
  readonly revision?: number | undefined;
  /** Zero-based index of the first relation in the page. */
  readonly offset?: number | undefined;
  /** Maximum relations in the page, between 1 and 50. */
  readonly limit?: number | undefined;
}

/** One page of direct, registered relationships within the workbook. */
export interface WorkbookFormulaTracePage {
  /** Revision of the calculation checkpoint. */
  readonly revision: number;
  /** Source cell or region. */
  readonly target: WorkbookRange;
  /** Direction used for the query. */
  readonly direction: WorkbookFormulaTraceDirection;
  /** Number of distinct direct relations at this revision. */
  readonly count: number;
  /** Rectangular precedents or individual dependent formula cells, in workbook order. */
  readonly ranges: readonly WorkbookRange[];
  /** Offset for the following page, if any. */
  readonly nextOffset: number | null;
}

/** Language used for function descriptions. Formula identifiers are locale-independent. */
export type WorkbookFormulaHelpLocale = "zh-CN" | "en-US";

/** Engine-neutral groups for standard spreadsheet functions. */
export type WorkbookFormulaCategory = "financial" | "date" | "math" | "statistics" | "lookup"
  | "database" | "text" | "logic" | "information" | "engineering" | "compatibility" | "web" | "array" | "custom";

/** Authored parameter guidance from the installed calculation provider. */
export interface WorkbookFormulaParameter {
  /** Localized argument name. */
  readonly name: string;
  /** Localized role of the argument. */
  readonly detail: string;
  /** Suggested argument syntax, when supplied. */
  readonly example: string;
  /** Whether the argument may be omitted. */
  readonly optional: boolean;
  /** Whether this argument is part of a repeating group. */
  readonly repeatable: boolean;
}

/** A function offered by the workbook's calculation provider. */
export interface WorkbookFormulaFunction {
  /** Canonical function identifier used in formula input. */
  readonly name: string;
  /** Category for discoverability. */
  readonly category: WorkbookFormulaCategory;
  /** Localized one-line purpose. */
  readonly summary: string;
  /** Localized description. */
  readonly description: string;
  /** Arguments in formula order. */
  readonly parameters: readonly WorkbookFormulaParameter[];
  /** Largest supported arity, when known and finite. */
  readonly maximumArguments?: number | undefined;
}

/** An unchanged span in authored formula syntax. */
export interface WorkbookFormulaToken {
  /** Identifiers, punctuation, or a quoted/bracketed literal or reference. */
  readonly kind: "word" | "symbol" | "opaque";
  /** Token text as authored. */
  readonly text: string;
  /** Inclusive UTF-16 start. */
  readonly start: number;
  /** Exclusive UTF-16 end. */
  readonly end: number;
}
