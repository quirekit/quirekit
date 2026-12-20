import type { WorkbookCommentActor } from "../../comments/types";
import { defaultWorkbookCalculationSettings } from "../../formula/settings/model";
import { readWorkbookPresentation } from "./presentation";
import type { WorkbookAddress, WorkbookCalculation, WorkbookCalculationSource, WorkbookPresentationMetadata, WorkbookRange, WorkbookSnapshot } from "../../model/types";
import { createWorkbookCalculation } from "../calculation/runtime";
import { assertWorkbookSpillLayout, retainWorkbookSpillCalculation } from "../calculation/spill";
import { createWorkbookEvents } from "../events";
import { createWorkbookModelReader, createWorkbookRevisionModels } from "../journal/models";
import { prepareWorkbookRestoration } from "../journal/restoration";
import type { WorkbookPublicationPolicy } from "../journal/types";
import type { WorkbookPresentationRead, WorkbookReceipt, WorkbookRevisionEvent, WorkbookSessionOptions } from "../types";
import { createNumberPublisher } from "../numbers/publication";
import { borrowCalculationInputs } from "./inputs";
import { createWorkbookPublisher } from "./publish";
import type { WorkbookPublicationState } from "./types";

/**
 * Owns the inputs, layout, and calculation for one published workbook revision.
 * @param initial - Authored workbook checkpoint.
 * @param options - Retained appearance and calculation adapter.
 * @param authorize - Checks writes at preparation and publication time.
 * @param commentActor - Trusted discussion identity at publication.
 * @param pause - Opt-in scheduling for the initial calculation only.
 * @returns Workbook stores and the single-writer publication step.
 */
export async function openWorkbookPublication(
  initial: WorkbookSnapshot, options: Pick<WorkbookSessionOptions, "appearance" | "calculation">,
  authorize: (scopes: readonly WorkbookRange[]) => void, commentActor: () => WorkbookCommentActor | null,
  pause?: () => Promise<void>
) {
  const sourceDateSystem = initial.dateSystem;
  const dateSystem = sourceDateSystem ?? "1900";
  const state: WorkbookPublicationState = {
    models: createWorkbookRevisionModels(initial, options.appearance),
    revision: initial.revision
  };
  const ownsNativeTables = initial.structuredTables !== undefined || state.models.tables.list().length > 0;
  const calculation = createWorkbookCalculation(options.calculation, await openProjection(),
    () => withPrecisionFormats(inputs()), () => state.models.structure.appearance(),
    address => {
      const input = state.models.store.get(address);
      return (input?.kind === "formula" ? input.externalResult : undefined) ?? state.models.formulaResults?.read(address);
    });
  if (!state.models.formulaResults && calculation.spills().length > 0) {
    try {
      assertWorkbookSpillLayout(calculation.spills(), range => state.models.merges.list(range.sheetId, range).length > 0);
      state.models.formulaResults = retainWorkbookSpillCalculation(inputs(), calculation.read, calculation.spills());
    }
    catch (error) { calculation.close(); throw error; }
  }
  const events = createWorkbookEvents<WorkbookRevisionEvent>();

  /** @returns Native table definitions if the session owns them, including an explicitly empty list. */
  function nativeTables(): WorkbookSnapshot["structuredTables"] {
    const tables = state.models.tables.list();
    return ownsNativeTables || tables.length ? tables : undefined;
  }

  /** @param source - Worksheet metadata or a complete checkpoint.
   * @returns Calculator metadata from the same canonical models as the authored inputs. */
  function withCalculationMetadata<Source extends WorkbookPresentationMetadata>(source: Source) {
    const { models } = state;
    const snapshot = models.conditional.checkpoint(source);
    const structuredTables = nativeTables();
    return { ...snapshot, ...(models.definedNames.length && { definedNames: models.definedNames }),
      ...(models.externalLinks.length && { externalLinks: models.externalLinks }),
      ...(structuredTables && { structuredTables }),
      ...(models.calculationSettings !== defaultWorkbookCalculationSettings && { calculationSettings: models.calculationSettings }),
      ...(models.formulaResults && { formulaResults: models.formulaResults.entries }),
      ...(models.formulaPendingRevision !== undefined && { formulaPendingRevision: models.formulaPendingRevision }) };
  }

  /** @returns Authored inputs, names and formula-driven rules for detached calculation and recovery. */
  function inputs(): WorkbookSnapshot {
    return withCalculationMetadata(state.models.store.snapshot(state.revision));
  }

  /** @param source - Authored calculation inputs. @returns Explicit formats when they affect numeric results. */
  function withPrecisionFormats<Source extends WorkbookPresentationMetadata>(source: Source): Source {
    const { models } = state;
    return models.calculationSettings.precisionAsDisplayed ? models.formats.checkpoint(source) : source;
  }

  /** @returns Independent calculation initialized from the validated opening revision, if configured. */
  async function openProjection(): Promise<WorkbookCalculation | undefined> {
    const factory = options.calculation;
    if (!factory) return undefined;
    const { models: { store, structure }, revision } = state;
    const project = pause && factory.openInitialInputs ? factory.openInitialInputs : factory.openFromInputs;
    if (!project) return factory(withPrecisionFormats(inputs()), structure.appearance());

    // The store is private until opening finishes. Drop the borrowed read after the adapter has installed its own model.
    const borrowed = borrowCalculationInputs(store, pause);
    const source: WorkbookCalculationSource = {
      version: 1, id: store.id, name: store.name, dateSystem: sourceDateSystem, revision, sheets: store.worksheetPresentations(),
      ...borrowed.readers
    };
    try { return await project.call(factory, withPrecisionFormats(withCalculationMetadata(source)), structure.appearance()); }
    finally { borrowed.release(); }
  }

  /** @param source - Workbook layout or full checkpoint. @returns Its committed geometry, formats, links and rules. */
  function present<Source extends WorkbookPresentationMetadata>(source: Source): Source {
    const { models } = state;
    const positioned = models.structure.checkpoint(models.formats.checkpoint(source));
    const rules = models.checkboxes.checkpoint(models.validations.checkpoint(models.merges.checkpoint(positioned, models.structure.appearance())));
    return models.hyperlinks.checkpoint(rules);
  }

  /** @returns Committed inputs and layout in their current coordinate space. */
  function checkpoint(): WorkbookSnapshot {
    const { models } = state;
    const snapshot = models.drawings.checkpoint(models.charts.checkpoint(present(inputs())));
    const pivotTables = models.pivots.list();
    const commentThreads = models.comments.list();
    const { tableMergeRecipes } = models;
    return { ...snapshot, ...(tableMergeRecipes.length && { tableMergeRecipes }), ...(pivotTables.length && { pivotTables }), ...(commentThreads.length && { commentThreads }) };
  }

  const context = { state, dateSystem, calculation, checkpoint, authorize, commentActor, notify: events.emit };
  const publish = createWorkbookPublisher(context);
  const publishNumbers = createNumberPublisher(context, withCalculationMetadata);

  /** @param kind - History direction. @param operationId - Identity of this publication. @param target - Trusted historical state.
   * @param recheck - Final authorization and lifetime check. @param resetHistory - Invalidates old local inverse patches.
   * @param policy - Durable write or confirmed replay.
   * @returns The new revision after installing the whole checkpoint. */
  async function restore(kind: WorkbookRevisionEvent["kind"], operationId: string, target: WorkbookSnapshot,
    recheck: () => void, resetHistory: () => void, policy: WorkbookPublicationPolicy): Promise<WorkbookReceipt> {
    const { next, scopes, entry, receipt } = prepareWorkbookRestoration(state.models, dateSystem, state.revision, kind, operationId, target, policy);
    const staged = createWorkbookRevisionModels(next, options.appearance);
    /** Durably records the prepared transition before changing the published model or evaluator. */
    function install(): void {
      recheck();
      if (!policy.replay) authorize(scopes);
      policy.persist?.(structuredClone(entry));
      state.models = staged;
      state.revision = receipt.revision;
      resetHistory();
    }
    if (!policy.replay) authorize(scopes);
    await calculation.replace(next, install, staged.structure.appearance());
    events.emit(Object.freeze({ kind, receipt, changes: entry.draft.changes }));
    return receipt;
  }

  return {
    get store() { return state.models.store; },
    get formats() { return state.models.formats; },
    get revision() { return state.revision; },
    /** @returns The retained calculation at the current revision, if present. */
    formulaResults() { return state.models.formulaResults?.entries; },
    /** @returns Published dynamic arrays in workbook order. */
    formulaSpills() { return state.models.formulaResults?.spills.entries ?? []; },
    /** @param address - Workbook cell. @returns Its published array if present. */
    formulaSpillAt(address: WorkbookAddress) { return state.models.formulaResults?.spills.at(address); },
    /** @returns Revision whose formula inputs still need calculation, if any. */
    formulaPendingRevision() { return state.models.formulaPendingRevision; },
    dateSystem, calculation, checkpoint, publish, publishNumbers, restore,
    ...createWorkbookModelReader(() => state.models),
    /** @param assertOpen - Session lifetime check. @returns Published layout and a sparse read at its revision. */
    readPresentation(assertOpen: () => void): WorkbookPresentationRead {
      assertOpen();
      const { models: { conditional, store }, revision } = state;
      const structuredTables = nativeTables();
      const layout = present(conditional.checkpoint({
        id: store.id, name: store.name, dateSystem, revision, sheets: store.worksheetPresentations(),
        ...(structuredTables && { structuredTables })
      }));
      return readWorkbookPresentation(context, layout, assertOpen);
    },
    /** @returns Detached snapshot including any retired worksheet IDs. */
    snapshot(): WorkbookSnapshot {
      const { models } = state;
      const snapshot = models.images.checkpoint(checkpoint());
      if (models.worksheetIds.size === snapshot.sheets.length) return snapshot;
      const live = new Set(snapshot.sheets.map(sheet => sheet.id));
      return { ...snapshot, retiredSheetIds: [...models.worksheetIds].filter(id => !live.has(id)) };
    },
    subscribe: events.subscribe,
    clearObservers: events.clear
  };
}
