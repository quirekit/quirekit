import type { WorkbookCommentActor } from "../../comments/types";
import type { createWorkbookStore } from "../../model/store";
import type { WorkbookRange, WorkbookSnapshot } from "../../model/types";
import type { createWorkbookFormatStore } from "../../presentation/store";
import type { createWorkbookCalculation } from "../calculation/runtime";
import type { createWorkbookRevisionModels } from "../journal/models";
import type { WorkbookDraft, WorkbookRevisionEvent } from "../types";
import type { prepareWorkbookPublication } from "./prepare";

/** Canonical models and revision replaced together when a checkpoint is restored. */
export interface WorkbookPublicationState {
  /** Stores exposed to queries at the current revision. */
  models: ReturnType<typeof createWorkbookRevisionModels>;
  /** Latest installed revision. */
  revision: number;
}

/** Stores and ports used throughout an authorized publication. */
export interface WorkbookPublicationContext {
  /** Current published state. */
  state: WorkbookPublicationState;
  /** Calculation engine associated with the published state. */
  calculation: Awaited<ReturnType<typeof createWorkbookCalculation>>;
  /** Workbook epoch used for validating date and time inputs. */
  dateSystem: NonNullable<WorkbookSnapshot["dateSystem"]>;
  /** @returns The full authored checkpoint including layout and rules. */
  checkpoint: () => WorkbookSnapshot;
  /** @param ranges - Writes whose permissions must still be valid. */
  authorize: (ranges: readonly WorkbookRange[]) => void;
  /** @returns Authenticated discussion identity at the time of publication. */
  commentActor: () => WorkbookCommentActor | null;
  /** @param event - Durable revision to deliver to subscribers. */
  notify: (event: WorkbookRevisionEvent) => void;
}

/** Structural stages and write scopes prepared before calculations run. */
export type WorkbookPublicationPlan = ReturnType<typeof prepareWorkbookPublication>;

/** Detached calculation results and backing stores to install with the authored edit. */
export interface WorkbookPublicationResults {
  /** Exact patch to serialize in the durable journal. */
  recordedDraft: WorkbookDraft;
  /** Net patch measured from the original drag, shared by local and room history. */
  fillUndo: WorkbookDraft | undefined;
  /** Replacement cell store for a structural worksheet edit. */
  nextStore: ReturnType<typeof createWorkbookStore> | undefined;
  /** Replacement format store for a structural worksheet edit. */
  nextFormats: ReturnType<typeof createWorkbookFormatStore> | undefined;
  /** Published formula results or undefined when managed exclusively by the engine. */
  nextFormulaResults: WorkbookPublicationState["models"]["formulaResults"];
  /** Committed revision awaiting explicit recalculation in manual mode. */
  pendingRevision: number | undefined;
}
