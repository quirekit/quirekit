import type { WorkbookRange } from "../../model/types";
import type { WorkbookCommitOptions, WorkbookDraft } from "../types";

/** A local numeric operation over an existing, fully populated rectangle. */
export interface WorkbookNumberEdit {
  /** Identity shared with other operations in the session. */
  readonly operationId: string;
  /** Exact revision when the user approved the rectangle. */
  readonly baseRevision: number;
  /** The entire authorized rectangle, including hidden positions. */
  readonly target: WorkbookRange;
  /** Arithmetic to perform independently on each number. */
  readonly operation: "add" | "multiply";
  /** Finite addend or multiplier. */
  readonly operand: number;
}

/** Immutable preview bound to one local numeric clipboard payload. */
export interface WorkbookNumberPaste {
  /** Identity for receipt reuse with this particular preview. */
  readonly id: string;
  /** Number of complete source rows. */
  readonly rows: number;
  /** Common width across all rows. */
  readonly columns: number;
  /** First value to display before confirmation. */
  readonly first: number;
  /** Final value in the opposite corner of this rectangle. */
  readonly last: number;
}

/** Progress for reading a detached numeric clipboard payload. */
export interface WorkbookNumberPasteOptions {
  /** Cancellation never produces a partial preview. */
  readonly signal?: AbortSignal | undefined;
  /** @param read - Characters checked. @param total - Total length of the supplied text. */
  readonly progress?: ((read: number, total: number) => void) | undefined;
}

/** Local replacement of an existing numeric rectangle using a reviewed clipboard preview. */
export interface WorkbookNumberPasteEdit extends Pick<WorkbookNumberEdit, "operationId" | "baseRevision" | "target"> {
  /** Paste only numeric values, retaining destination formatting. */
  readonly operation: "paste";
  /** Preview returned from prepareWorkbookNumberPaste, with exactly the destination's shape. */
  readonly operand: WorkbookNumberPaste;
}

/** All requests supported by a single local numeric transaction. */
export type WorkbookNumberRequest = WorkbookNumberEdit | WorkbookNumberPasteEdit;

/** Lifetime and progress signals for one local edit. */
export interface WorkbookNumberOptions extends Pick<WorkbookCommitOptions, "authorize" | "signal"> {
  /** @param done - Positions checked in private buffers. @param total - Area of the entire target. */
  readonly progress?: ((done: number, total: number) => void) | undefined;
  /** @param processed - Calculation inputs visited at batch boundaries across all worksheets, including unchanged values. */
  readonly calculationProgress?: ((processed: number) => void) | undefined;
}

/** Private reversible scalar patch. These buffers never enter journals, receipts or caller callbacks. */
export interface WorkbookNumberPatch {
  /** Immutable target at this point in the local history. */
  readonly numericRange: WorkbookRange;
  /** Inputs to verify on reapplication. */
  readonly before: Float64Array;
  /** Replacement positions in the same row-major order. */
  readonly after: Float64Array;
  /** Actual number of modified values. */
  readonly changed: number;
}

/** One reversible local history item. Journalled edits always use ordinary drafts. */
export type WorkbookLocalEdit = WorkbookDraft | WorkbookNumberPatch;
