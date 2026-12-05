import type { WorkbookFormulaPendingChange, WorkbookFormulaResultsChange, WorkbookFormulaSpill, WorkbookStoredFormulaResult } from "../../formula/results/types";
import type { WorkbookAddress, WorkbookCalculation, WorkbookCellChange, WorkbookCellResult, WorkbookSnapshot } from "../../model/types";
import type { WorkbookAppearance } from "../../presentation/types";
import type { WorkbookPositionEdit } from "../../structure/types";
import type { WorkbookDraft } from "../types";
import type { createWorkbookCalculation } from "./runtime";

/** Installs an edit using the exact computed scalar and array results from its projection. */
export type WorkbookCalculationPublication<Result> = (
  read: (address: WorkbookAddress) => WorkbookCellResult, spills: readonly WorkbookFormulaSpill[]
) => Result;

/** Checks staged values before the synchronous publication phase. */
export type WorkbookCalculationPreparation = (
  read: (address: WorkbookAddress) => WorkbookCellResult, spills: readonly WorkbookFormulaSpill[],
  testFormulas?: WorkbookCalculation["testFormulas"]
) => void | Promise<void>;

/** Only the data required to decide which formula values a publication installs. */
export interface WorkbookCalculationTransition {
  /** Current calculation projector and isolated solve method. */
  readonly calculation: Awaited<ReturnType<typeof createWorkbookCalculation>>;
  /** Already checked workbook operation and any authoritative outcome. */
  readonly draft: WorkbookDraft;
  /** Whether the peer is installing results from the authority. */
  readonly replay: boolean;
  /** Last authoritative results, when retained by this revision. */
  readonly results?: readonly WorkbookStoredFormulaResult[] | undefined;
  /** Last manual change still waiting for calculation. */
  readonly pendingRevision?: number | undefined;
  /** Source workbook uses deferred calculation. */
  readonly wasManual: boolean;
  /** The installed workbook will use deferred calculation. */
  readonly manual: boolean;
  /** Base number formats also participate in this revision's calculation. */
  readonly precisionAsDisplayed: boolean;
  /** New revision of this publication. */
  readonly revision: number;
  /** Edit changes literal inputs, formulas, or calculation dependencies. */
  readonly affectsCalculation: boolean;
  /** Actual input and formula differences. */
  readonly inputs: readonly WorkbookCellChange[];
  /** Positional steps in the direction applied by this revision. */
  readonly positions: readonly WorkbookPositionEdit[];
  /** Filter, outline, and source layout at the new revision. */
  readonly appearance?: WorkbookAppearance | undefined;
  /** @returns The last unchanged workbook, if a new calculation needs its basis. */
  readonly previous: () => WorkbookSnapshot;
  /** @returns Authored inputs and settings after the pending edit. */
  readonly next: () => WorkbookSnapshot;
}

/** Formula outcomes carried by an authoritative workbook operation. */
export interface WorkbookCalculationEffects {
  /** Retained values changed by the transaction. */
  readonly results?: WorkbookFormulaResultsChange | undefined;
  /** Reversible manual calculation lag. */
  readonly pending?: WorkbookFormulaPendingChange | undefined;
}
