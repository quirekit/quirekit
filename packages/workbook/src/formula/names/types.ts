import type { WorkbookRange, WorkbookValue } from "../../model/types";

/** Contents of a defined name resolved against the workbook's sheet identities. */
export type WorkbookDefinedNameTarget =
  | { readonly kind: "range"; readonly range: WorkbookRange; readonly wholeAxis?: "row" | "column" | undefined;
    /** The absolute single cell identifies the source of a dynamic range. */
    readonly spill?: true | undefined }
  | { readonly kind: "value"; readonly value: WorkbookValue }
  | { readonly kind: "error" };

/** User or producer definition available for use in formulas. */
export interface WorkbookDefinedName {
  /** Stable identity for edits and history within the workbook session. */
  readonly id: string;
  /** Authored spelling, unique without case in the scope. */
  readonly name: string;
  /** Local sheet identity. Omission grants workbook scope. */
  readonly scopeSheetId?: string | undefined;
  /** Absolute region, scalar constant, or broken reference. */
  readonly target: WorkbookDefinedNameTarget;
  /** Optional authored description. */
  readonly comment?: string | undefined;
  /** Native name visibility. */
  readonly hidden?: boolean | undefined;
}

/** Reversible edit of one name, independent of worksheet order. */
export interface WorkbookDefinedNameChange {
  /** Identity shared by both sides of the edit. */
  readonly id: string;
  /** Definition before the edit, or null when it is newly created. */
  readonly before: WorkbookDefinedName | null;
  /** Definition after the edit, or null when deleted. */
  readonly after: WorkbookDefinedName | null;
}

/** Parameters of the described command using the declared target for a range. */
export interface WorkbookDefineNameOptions {
  /** Existing definition identity or a fresh ID. */
  readonly id: string;
  /** New or updated name. */
  readonly name: string;
  /** Local scope. Omission sets workbook scope. */
  readonly scopeSheetId?: string | undefined;
  /** Authored description. */
  readonly comment?: string | undefined;
  /** If supplied, a constant rather than the command range. */
  readonly value?: WorkbookValue | undefined;
  /** Preserve native whole-row or whole-column notation. */
  readonly wholeAxis?: "row" | "column" | undefined;
  /** Resolve the single target source as its current dynamic range. */
  readonly spill?: true | undefined;
}

/** Identifier use in an authored formula, with its lexical scope and source offsets. */
export interface WorkbookNameReference {
  /** Normal formula spelling. */
  readonly name: string;
  /** Sheet qualifier as a decoded worksheet name. */
  readonly qualifier?: string | undefined;
  /** Beginning of the complete reference. */
  readonly start: number;
  /** Beginning of the name, after any sheet qualifier. */
  readonly nameStart: number;
  /** End of the complete reference, exclusive. */
  readonly end: number;
  /** Local LET or LAMBDA identifiers visible at this use. */
  readonly locals: ReadonlySet<string>;
}
