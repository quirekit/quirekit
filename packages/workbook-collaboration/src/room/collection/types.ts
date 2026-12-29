import type { WorkbookRange } from "@quirekit/workbook";
import type { WorkbookRoomCursor } from "../types";

/** Value types handled by both the published form and workbook append. */
export type WorkbookCollectionFieldKind = "text" | "number" | "date" | "choice";

/** Options supplied by a collection form owner for one header column. */
export interface WorkbookCollectionFieldOptions {
  /** Picker and literal workbook value type. */
  readonly kind: WorkbookCollectionFieldKind;
  /** Whether a blank answer is rejected. */
  readonly required: boolean;
  /** Allowed strings, in display order, for single choice. */
  readonly choices?: readonly string[] | undefined;
}

/** Public question, detached from workbook coordinates. */
export interface WorkbookCollectionField extends WorkbookCollectionFieldOptions {
  /** Approved heading shown to respondents. */
  readonly label: string;
}

/** All data a submit-only visitor can read from the form. */
export interface WorkbookCollectionForm {
  /** Owner-authored title. */
  readonly title: string;
  /** Visible questions in the order of the answer vector. */
  readonly fields: readonly WorkbookCollectionField[];
}

/** Owner's reviewed snapshot of the form to publish. */
export interface WorkbookCollectionDraft {
  /** Exact confirmed state used to select and preview the header. */
  readonly basis: WorkbookRoomCursor;
  /** Single text heading row within the ordinary worksheet. */
  readonly header: WorkbookRange;
  /** Form title supplied by the owner. */
  readonly title: string;
  /** One option set for each column from left to right. */
  readonly fields: readonly WorkbookCollectionFieldOptions[];
}

/** Private binding between the public questions and the native workbook. */
export interface WorkbookCollectionBinding extends WorkbookCollectionForm {
  /** Room log position of the captured header coordinates. */
  readonly sequence: number;
  /** Initial heading row, before later structural edits. */
  readonly header: WorkbookRange;
}

/** Resolved submit-only grant, held by the authenticated host. */
export interface WorkbookCollectionGrant {
  /** Stable form identity for request deduplication. */
  readonly id: string;
  /** Active workbook owner who delegated this append. */
  readonly owner: string;
  /** Published questions and private coordinates. */
  readonly form: WorkbookCollectionBinding;
}

/** A respondent's exact request, reused after an ambiguous network result. */
export interface WorkbookCollectionSubmission {
  /** UUID chosen once for this answer vector. */
  readonly id: string;
  /** Literal answers in the order of the published questions. */
  readonly answers: readonly string[];
}

/** Host functions available to a submit-only form page. */
export interface SheetCollectionResponseHost {
  /** @param signal - Page lifetime. @returns Public title and fields. */
  read(signal: AbortSignal): Promise<WorkbookCollectionForm>;
  /** @param submission - Literal responses and request ID. @param signal - Page lifetime. @returns Completion after the workbook accepts the answers. */
  submit(submission: WorkbookCollectionSubmission, signal: AbortSignal): Promise<void>;
}
