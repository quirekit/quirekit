import type { WorkbookValidationError } from "../../data/validation/evaluation/evaluate";
import type { WorkbookFillModeChange } from "../../data/fill/types";
import type { WorkbookFormulaResultsChange } from "../../formula/results/types";
import type { WorkbookSnapshot } from "../../model/types";
import type { WorkbookCommitOptions, WorkbookDraft, WorkbookCandidate, WorkbookEdit, WorkbookReceipt, WorkbookRevisionEvent, WorkbookSession, WorkbookSessionOptions, WorkbookStagedEdit, WorkbookStagedStep, WorkbookStagedView } from "../types";

/** Canonical JSON data for one accepted workbook transaction, including unchanged commands. */
export interface WorkbookJournalEntry {
  /** Version of the replay contract. */
  readonly version: 1;
  /** Workbook namespace of the checkpoint that owns the transaction. */
  readonly workbookId: string;
  /** Direction used to interpret position history. */
  readonly kind: WorkbookRevisionEvent["kind"];
  /** Identity and exact revisions before and after publication. */
  readonly receipt: WorkbookReceipt;
  /** Detached changes in publication order, with input and format preconditions. */
  readonly draft: WorkbookDraft;
  /** Confirmed full state for a historical restoration, with its original revision. */
  readonly checkpoint?: WorkbookSnapshot | undefined;
}

/** Trusted host persistence for an authoritative workbook session. */
export interface WorkbookJournalOptions extends WorkbookSessionOptions {
  /** Maximum private staged transactions retained by this authority. Local sessions retain one. */
  readonly stagedEditLimit?: number | undefined;
  /** @param entry - Completely checked transition. Throw before saving to cancel publication.
   * @param fillUndo - Original-to-final patch of a fill replacement, when it differs from the published transition.
   * @returns Only after the durable transaction has committed. This hook is synchronous. */
  readonly persist?: ((entry: WorkbookJournalEntry, fillUndo?: WorkbookDraft) => undefined) | undefined;
}

/** An authority-calculated staged checkpoint, private until explicitly published. */
export interface WorkbookJournalDraftCheckpoint {
  /** Exact patch for installing a detached reading projection. */
  readonly entry: WorkbookJournalEntry;
  /** Detached review data, bearing a fresh checkpoint identity. */
  readonly candidate: WorkbookCandidate;
  /** Counts at this checkpoint. */
  readonly step: WorkbookStagedStep;
  /** Advisory validation awaiting a separate user decision. */
  readonly warning?: Pick<WorkbookValidationError, "count" | "issues"> | undefined;
}

/** Trusted journal authority's staged transaction. */
export interface WorkbookJournalStagedEdit extends WorkbookStagedEdit {
  /** @returns The exact calculated draft and review without registering a publishable candidate. */
  checkpoint(): WorkbookJournalDraftCheckpoint;
}

/** A detached replica of one authorized staged checkpoint. */
export interface WorkbookJournalDraftProjection {
  /** Read-only queries scoped to the lifetime of the detached projection. */
  readonly view: WorkbookStagedView;
  /** Closes the calculator and disables every query. */
  close(): void;
}

/** Native workbook and the trusted interface for a server or authorized replica. */
export interface WorkbookJournal {
  /** Same read, preparation and event contract as a local workbook. */
  readonly session: WorkbookSession;
  /** @param request - Identity and fixed starting revision. @param caller - Request lifetime and authority.
   * @returns Private native staging with checkpoint access reserved for the journal host. */
  beginStagedEdit(request: Omit<WorkbookEdit, "commands">, caller?: Pick<WorkbookCommitOptions, "signal" | "authorize">): WorkbookJournalStagedEdit;
  /** @param checkpoint - Exact privately prepared patch returned by this replica's authority.
   * @param caller - Lifetime and current reading policy. @returns A detached projection without live history. */
  projectDraft(checkpoint: WorkbookJournalEntry, caller?: Pick<WorkbookCommitOptions, "signal" | "authorize">): Promise<WorkbookJournalDraftProjection>;
  /** @param entry - Exact transaction from the room owning this replica.
   * @returns The local receipt after validating and installing the confirmed transition. */
  replay(entry: WorkbookJournalEntry): Promise<WorkbookReceipt>;
  /** @param request - Replacement from the room's exact head. @param previous - Trusted original-to-current committed fill.
   * @param options - Renewed authority and validation approval. @returns The durably accepted new mode. */
  changeFillMode(request: WorkbookFillModeChange, previous: WorkbookDraft, options?: WorkbookCommitOptions): Promise<WorkbookReceipt>;
  /** @param source - Original, accepted edit retrieved by the host.
   * @param direction - Conditional undo or redo of that exact edit.
   * @param operationId - Fresh identity for the history operation.
   * @param baseRevision - Exact predecessor selected by the host.
   * @param options - Caller cancellation and renewed authorization.
   * @returns A new receipt, including the result of the host's durability hook. */
  reviseHistory(source: WorkbookJournalEntry, direction: "undo" | "redo", operationId: string, baseRevision: number,
    options?: WorkbookCommitOptions): Promise<WorkbookReceipt>;
  /** @param target - Trusted historical state from the same journal.
   * @param kind - Effect on author history. @param operationId - New publication identity.
   * @param baseRevision - Exact current revision. @param options - Renewed authorization and cancellation.
   * @returns The new durable revision after installing the historical state. */
  restore(target: WorkbookSnapshot, kind: WorkbookRevisionEvent["kind"], operationId: string, baseRevision: number,
    options?: WorkbookCommitOptions): Promise<WorkbookReceipt>;
}

/** Options for the final installation of an already prepared transaction. */
export interface WorkbookPublicationPolicy {
  /** Private calculation before derived writes. The complete draft must still pass input validation. */
  readonly pendingDerivedWrites?: boolean | undefined;
  /** Explicit results already computed in this private transaction, before refreshing its generated tables. */
  readonly recalculationBasis?: WorkbookFormulaResultsChange | undefined;
  /** Trusted planning basis when replacing the most recent native fill. */
  readonly fill?: { readonly previous: WorkbookDraft; readonly desired: WorkbookDraft } | undefined;
  /** Whether explicitly authorized validation warnings can be accepted. */
  readonly acceptWarnings?: boolean | undefined;
  /** @param warning - Non-blocking warning surfaced by an isolated trial publication. */
  readonly onValidationWarning?: ((warning: WorkbookValidationError) => void) | undefined;
  /** Receipt of a trusted transaction that is being replayed. */
  readonly replay?: WorkbookReceipt | undefined;
  /** @param entry - Validated local transaction just before publication. @returns Completion after a synchronous durable write. */
  readonly persist?: WorkbookJournalOptions["persist"];
}
