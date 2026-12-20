import type { createWorkbookCommands } from "../../commands/registry";
import type { createWorkbookCandidateInspector } from "../inspect";
import type { WorkbookJournalOptions } from "../journal/types";
import type { openWorkbookPublication } from "../publication/runtime";
import type { WorkbookDraftSource, WorkbookSession } from "../types";

/** Methods that share operation identities, native candidate receipts and one writer lane. */
export type WorkbookSessionEditMethods = Pick<WorkbookSession,
  "prepare" | "transformNumbers" | "changeFillMode" | "beginStagedEdit" | "inspectCandidate" | "commit"
  | "cancel" | "getReceipt" | "undo" | "redo" | "history" | "historyPosition">;

/** Session-owned ports used by edit candidates, staged edits and history. */
export interface WorkbookSessionEditOptions {
  /** Local session without replication or journal hooks. */
  local: boolean;
  /** Published workbook whose revision every operation checks. */
  workbook: Awaited<ReturnType<typeof openWorkbookPublication>>;
  /** Trusted session settings for detaching candidate views. */
  options: WorkbookJournalOptions;
  /** Draft reads and write permissions at the current revision. */
  draftSource: WorkbookDraftSource;
  /** Command registry for the enabled workbook operations. */
  commands: ReturnType<typeof createWorkbookCommands>;
  /** Generates an isolated view of the proposed edit. */
  inspect: ReturnType<typeof createWorkbookCandidateInspector>;
  /** Rejects operations after the enclosing session closes. */
  assertOpen: () => void;
  /** @param run - Operation requiring exclusive access to the calculator or journal. @returns Its serialized outcome. */
  enqueue: <Result>(run: () => Promise<Result>) => Promise<Result>;
  /** Optional durability hook shared with journal operations. */
  persist: WorkbookJournalOptions["persist"];
}
