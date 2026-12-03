import type { WorkbookAddress, WorkbookCellResult, WorkbookRange, WorkbookValue } from "../../model/types";

/** Native comparison names shared with SpreadsheetML. */
export type WorkbookValidationOperator = "between" | "notBetween" | "equal" | "notEqual"
  | "lessThan" | "lessThanOrEqual" | "greaterThan" | "greaterThanOrEqual";

/** Supported comparisons against a number, date or time serial, or text length. */
export type WorkbookValidationComparisonType = "whole" | "decimal" | "date" | "time" | "textLength";

/** Workbook behavior when input does not match a validation rule. */
export type WorkbookValidationLevel = "stop" | "warning" | "information";

/** Input assistance and error text attached to a rule. */
export interface WorkbookValidationMessage {
  /** Optional short heading. */
  readonly title?: string | undefined;
  /** Optional explanation. */
  readonly message?: string | undefined;
  /** Whether to display this message. Defaults to true when present. */
  readonly enabled?: boolean | undefined;
}

/** Prompt and enforcement settings shared by rule types. */
interface WorkbookValidationSettings {
  /** Explicit allowance for unfilled cells and empty results. Defaults to false. */
  readonly allowBlank?: boolean | undefined;
  /** Help displayed when the user selects the cell. */
  readonly prompt?: WorkbookValidationMessage | undefined;
  /** Behavior for invalid input. Omission disables enforcement. */
  readonly alert?: (WorkbookValidationMessage & { readonly level: WorkbookValidationLevel }) | undefined;
}

/** Reference to cell coordinates or to a name using ordinary formula scope. */
export type WorkbookValidationReference =
  | {
    readonly kind: "range";
    /** A1 bounds without a worksheet qualifier. Dollar markers are significant when relative is true. */
    readonly a1: string;
    /** Resolve axes without a dollar marker relative to the rule's upper-left target cell. */
    readonly relative?: true | undefined;
    /** Explicit source sheet, or the rule's owner when omitted. */
    readonly sheetId?: string | undefined;
    /** Resolve the single source cell to its current spilled result rectangle. */
    readonly spill?: true | undefined;
  }
  | {
    readonly kind: "name";
    /** Authored name, matched case-insensitively. */
    readonly name: string;
    /** Explicit local scope, or ordinary lookup from the rule's owner when omitted. */
    readonly scopeSheetId?: string | undefined;
  };

/** Literal values, a workbook reference, or an address removed by a structural edit. */
export type WorkbookValidationSource =
  | { readonly kind: "options"; readonly values: readonly string[] }
  | WorkbookValidationReference
  | { readonly kind: "broken" };

/** Consistent source reads from one published or candidate calculation revision. */
export interface WorkbookValidationReader {
  /** @param address - Option or input cell. @returns Its typed result. */
  result(address: WorkbookAddress): WorkbookCellResult;
  /** @param source - Workbook reference. @param owner - Worksheet owning the rule.
   * @param requireReady - Reject an unresolved calculation when validating an edit.
   * @returns Current one-dimensional option range, if available. */
  range(source: WorkbookValidationReference, owner: string, requireReady: boolean): WorkbookRange | undefined;
}

/** Literal text formats supported by validation ranges. */
export type WorkbookTextValidationType = "email" | "url" | "mobile" | "citizenId";

/** Gregorian date encoded independently of workbook date serials. */
export interface WorkbookCivilDate {
  /** Calendar year. */
  readonly year: number;
  /** Calendar month from one. */
  readonly month: number;
  /** Day of the month from one. */
  readonly day: number;
}

/** Fields encoded in a structurally valid 18-character mainland citizen ID. */
export interface WorkbookCitizenIdentity {
  /** Six-digit registered administrative division code. */
  readonly division: string;
  /** Birth date from the eight-digit date field. */
  readonly birth: WorkbookCivilDate;
  /** Sex encoded by the parity of the sequence number. */
  readonly sex: "女" | "男";
}

/** A dropdown that can present and validate several selections in one cell. */
export interface WorkbookListValidationDefinition extends WorkbookValidationSettings {
  /** Native sequence rule. */
  readonly type: "list";
  /** Literal or live values used to populate the choices. */
  readonly source: WorkbookValidationSource;
  /** Whether to show the dropdown affordance. Defaults to true. */
  readonly dropdown?: boolean | undefined;
  /** Allow distinct labels joined by commas in the order selected. */
  readonly multiple?: boolean | undefined;
  /** Enables colored labels when present. Entries override literal option colors by position. */
  readonly optionColors?: readonly (string | null)[] | undefined;
}

/** Portable cell validation definition. Target coordinates belong to the rule that references it. */
export type WorkbookValidationDefinition = WorkbookValidationSettings & (
  | { readonly type: "any" }
  | {
    /** Spreadsheet formula used as a predicate for the input. */
    readonly type: "custom";
    /** Expression in the coordinates of the rule's upper-left cell, starting with =. */
    readonly formula: string;
  }
  | { readonly type: WorkbookTextValidationType }
  | { readonly type: "image" }
  | WorkbookListValidationDefinition
  | {
    /** Accept numeric fractions and show them as a progress bar. */
    readonly type: "progress";
    /** Opaque sRGB fill from the preset or an imported spreadsheet. */
    readonly color?: string | undefined;
  }
  | { readonly type: WorkbookValidationComparisonType; readonly operator: WorkbookValidationOperator;
    readonly first: number; readonly second?: number | undefined }
);

/** One non-overlapping range and its value constraint. */
export interface WorkbookValidationRule {
  /** Cells to which this rule applies. */
  readonly range: WorkbookRange;
  /** How to evaluate and present the rule. */
  readonly definition: WorkbookValidationDefinition;
}

/** A validation region whose numeric cells are presented as percentages and progress bars. */
export interface WorkbookProgressValidationRule extends WorkbookValidationRule {
  /** Settings for a progress input range. */
  readonly definition: Extract<WorkbookValidationDefinition, { readonly type: "progress" }>;
}

/** Reversible validation settings of one worksheet. */
export interface WorkbookValidationChange {
  /** Stable worksheet identity. */
  readonly sheetId: string;
  /** Rules at the preceding revision. */
  readonly before: readonly WorkbookValidationRule[];
  /** Rules at the new revision. */
  readonly after: readonly WorkbookValidationRule[];
}

/** Current validation definition and its resolved options for an active cell. */
export interface WorkbookCellValidation {
  /** Complete applicable rule. */
  readonly rule: WorkbookValidationRule;
  /** Current typed options when the rule is a list. */
  readonly options?: readonly WorkbookValue[] | undefined;
}

/** Location and settings to show for one rejected value. */
export interface WorkbookValidationIssue {
  /** Invalid cell address. */
  readonly address: WorkbookAddress;
  /** Behavior requested by the rule. */
  readonly level: WorkbookValidationLevel;
  /** Authored error heading. */
  readonly title?: string | undefined;
  /** Authored error description. */
  readonly message?: string | undefined;
}
