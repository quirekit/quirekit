import type { WorkbookFillIntent } from "../../data/fill/types";
import type { WorkbookCalculationSettings } from "../../formula/settings/types";
import type { WorkbookRecalculation } from "../../formula/results/types";
import type { WorkbookFormulaPlan, WorkbookFormulaProbe } from "../../formula/types";
import type { WorkbookCommandContext } from "../../commands/types";
import type { WorkbookRange } from "../../model/types";
import type { WorkbookDraft, WorkbookDraftSource } from "../types";
import type { createWorkbookDraftModel } from "./model";
import type { createWorkbookDraftScope } from "./scope";

/** Mutable bookkeeping shared by every operation on one set of detached inputs. */
export interface WorkbookDraftFlags {
  /** Whether a write must be tracked as an authored validation input. */
  authored: boolean;
  /** Whether a formula write must count as authoring for manual calculation. */
  formulaAuthored: boolean;
  /** Whether the current write belongs to the pivot that owns the destination. */
  writingPivot: boolean;
  /** Whether the current edit contains one command across all checkpoints. */
  singleCommand: boolean;
  /** Exact fill operation that a host can project as a fill. */
  fill?: WorkbookFillIntent;
  /** Whether any command in the edit requires policy review. */
  risk: WorkbookDraft["risk"];
  /** Whether formula-dependent inputs have changed since the last checkpoint. */
  inputsChanged: boolean;
  /** Number of positions reserved for explicit checkbox initialization in this edit. */
  checkboxInitializationCells: number;
}

/** Workbook-wide calculation values and the basis needed to build their deltas. */
export interface WorkbookDraftCalculation {
  /** Calculation policy at the revision where the edit began. */
  originalSettings: WorkbookCalculationSettings;
  /** External workbook cache registry at the revision where the edit began. */
  originalExternalLinks: ReturnType<WorkbookDraftSource["externalLinks"]>;
  /** Current candidate calculation policy. */
  settings: WorkbookCalculationSettings;
  /** Current candidate cache registry. */
  externalLinks: ReturnType<WorkbookDraftSource["externalLinks"]>;
  /** Deferred request to refresh stored formula results. */
  recalculation?: WorkbookRecalculation;
}

/** Shared overlay, scope collection and structural deltas for one edit. */
export type WorkbookDraftModel = ReturnType<typeof createWorkbookDraftModel>;

/** Scoped visibility, input initialization and formula relocation operations. */
export type WorkbookDraftScope = ReturnType<typeof createWorkbookDraftScope>;

/** Checked inputs for commands against a single range at its current checkpoint. */
export interface WorkbookRangeDraft {
  /** Canonical range addressed by the command. */
  target: WorkbookRange;
  /** Worksheet that owns the target. */
  sheetId: string;
  /** Current name of the worksheet for relocating references. */
  sheetName: string;
  /** Heading-aware cell access for this command. */
  inputs: Pick<WorkbookCommandContext, "get" | "set" | "format" | "setHyperlink">;
}

/** Completes a formula-dependent operation at its current checkpoint. */
export type ApplyWorkbookDraftCalculation = <Result>(plan: WorkbookFormulaPlan<Result>, apply: (result: Result) => void) => void;

/** A calculation needed before the draft can produce its final writes. */
export type WorkbookDraftCheckpoint =
  | { readonly kind: "predicates"; readonly probes: readonly WorkbookFormulaProbe[] }
  | { readonly kind: "merge"; readonly draft: WorkbookDraft };

/** Retained source capabilities indexed by the worksheet's original identity. */
export interface WorkbookDraftSourceRestrictions {
  /** Whole-row and whole-column edits. */
  axisRestrictions: ReadonlyMap<string, string>;
  /** Cell insertions and deletions that shift part of the worksheet. */
  cellShiftRestrictions: ReadonlyMap<string, string>;
  /** Reordering cells covered by source layout. */
  sortRestrictions: ReadonlyMap<string, string>;
  /** Changes to frozen panes. */
  freezeRestrictions: ReadonlyMap<string, string>;
  /** Changes to persisted print settings. */
  printLayoutRestrictions: ReadonlyMap<string, string>;
}
