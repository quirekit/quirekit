import type { WorkbookCellResult, WorkbookRange } from "@quirekit/workbook";
import type { WorkbookRoomCursor } from "../types";

/** Owner's exact publication scope at the confirmed revision. */
export interface WorkbookQueryDraft {
  /** Room cursor observed while reviewing headings and columns. */
  readonly basis: WorkbookRoomCursor;
  /** Continuous source, with headings in the first row. */
  readonly range: WorkbookRange;
  /** Public title chosen by the publisher. */
  readonly title: string;
  /** Absolute worksheet columns to match, all required. */
  readonly criteria: readonly number[];
  /** Absolute worksheet columns whose display values may be returned. */
  readonly results: readonly number[];
}

/** Published label pinned to one worksheet column. */
export interface WorkbookQueryColumn {
  /** Absolute worksheet column at the bound revision. */
  readonly column: number;
  /** Reviewed literal heading. */
  readonly label: string;
}

/** Position and authorized columns of the reviewed data region. */
export interface WorkbookQueryLayout {
  /** Heading and data rows including any committed structural mapping. */
  readonly range: WorkbookRange;
  /** Condition fields in public presentation order. */
  readonly criteria: readonly WorkbookQueryColumn[];
  /** Display fields in public presentation order. */
  readonly results: readonly WorkbookQueryColumn[];
}

/** Private source binding persisted by a host. */
export interface WorkbookQueryBinding extends WorkbookQueryLayout {
  /** Confirmed sequence at publication. */
  readonly sequence: number;
  /** Reviewed public title. */
  readonly title: string;
}

/** Verified host credential, scoped to exactly one publication. */
export interface WorkbookQueryGrant {
  /** Stable publication identity. */
  readonly id: string;
  /** Current room member who created the publication. */
  readonly owner: string;
  /** Original, reviewed source and fields. */
  readonly binding: WorkbookQueryBinding;
}

/** Information available to a holder of both query credentials. */
export interface WorkbookQueryForm {
  /** Published title. */
  readonly title: string;
  /** Required query labels in argument order. */
  readonly criteria: readonly string[];
  /** Result labels in response order. */
  readonly results: readonly string[];
}

/** One exact match containing only permitted, formatted display values. */
export interface WorkbookQueryResult {
  /** Null when no unique visible record matches every condition. */
  readonly values: readonly string[] | null;
}

/** Uses the host's workbook number formatter without coupling the room to a grid. */
export type WorkbookQueryFormatter = (
  result: WorkbookCellResult, pattern: string | undefined, dateSystem: "1900" | "1904"
) => string;

/** Authority-only access for a host's separate publication and guest endpoints. */
export interface WorkbookRoomQueries {
  /** @param actor - Verified publisher. @param draft - Confirmed selection and field choices. @returns Private source binding. */
  describe(actor: string, draft: WorkbookQueryDraft): WorkbookQueryBinding;
  /** @param grant - Host-verified query credential. @returns Published fields when the binding remains valid. */
  form(grant: WorkbookQueryGrant): WorkbookQueryForm;
  /** @param resolve - Rechecks the host credential after admitted writes settle. @param answers - Exact required inputs.
   * @returns Bounded read-only result at one confirmed revision. */
  search(resolve: () => WorkbookQueryGrant | null, answers: unknown): Promise<WorkbookQueryResult>;
}

/** Guest transport scoped to a single link, independent of membership and the workbook UI. */
export interface SheetQueryGuestHost {
  /** @param code - Access code supplied by the publisher. @param signal - Request lifetime. @returns Published field labels. */
  unlock(code: string, signal: AbortSignal): Promise<WorkbookQueryForm>;
  /** @param code - Current access code. @param answers - Exact match values in field order. @param signal - Request lifetime.
   * @returns A bounded result without a workbook reference. */
  search(code: string, answers: readonly string[], signal: AbortSignal): Promise<WorkbookQueryResult>;
}
