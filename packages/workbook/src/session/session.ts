import { createWorkbookCommands } from "../commands/registry";
import { v4 as uuidv4 } from "uuid";
import { WorkbookError } from "../model/error";
import { validateWorkbookAddress, validateWorkbookRange } from "../model/range";
import type { WorkbookRange, WorkbookSnapshot } from "../model/types";
import { createWorkbookEvents } from "./events";
import { createWorkbookCandidateInspector } from "./inspect";
import { attachWorkbookJournal } from "./journal/runtime";
import type { WorkbookJournal, WorkbookJournalOptions } from "./journal/types";
import { openWorkbookPublication } from "./publication/runtime";
import { createWorkbookSessionReader } from "./read/runtime";
import type { WorkbookSession, WorkbookSessionOptions } from "./types";
import { createWorkbookDraftSource } from "./draft/source";
import { createWorkbookSessionEdits } from "./edit/runtime";

/**
 * Opens an isolated workbook session with replaceable calculation and one transaction history.
 * @param initial - Authored workbook checkpoint.
 * @param options - Host policy, calculation factory, and extra commands.
 * @returns An evaluated workbook ready to read and edit.
 */
export async function openWorkbook(initial: WorkbookSnapshot, options: WorkbookSessionOptions = {}): Promise<WorkbookSession> {
  return (await openWorkbookRuntime(initial, options, true)).session;
}

/** @param initial - Known baseline of the authoritative room or a replica.
 * @param options - Engine policy and trusted synchronous durability hook. @returns A native session and exact journal access. */
export function openWorkbookJournal(initial: WorkbookSnapshot, options: WorkbookJournalOptions = {}): Promise<WorkbookJournal> {
  return openWorkbookRuntime(initial, options, false);
}

/** @param initial - Sparse authored baseline. @param options - Trusted workbook configuration.
 * @param local - Allows local-only operations that have no serialized journal representation.
 * @returns The workbook session and journal methods sharing the same writer lane. */
async function openWorkbookRuntime(initial: WorkbookSnapshot, options: WorkbookJournalOptions,
  local: boolean): Promise<WorkbookJournal> {
  const persist = local ? undefined : options.persist;
  let open = true;
  let tail = Promise.resolve();
  const axisRestrictions = new Map(options.axisRestrictions);
  const cellShiftRestrictions = new Map(options.cellShiftRestrictions ?? options.axisRestrictions);
  const sortRestrictions = new Map(options.sortRestrictions);
  const freezeRestrictions = new Map(options.freezeRestrictions);
  const printLayoutRestrictions = new Map(options.printLayoutRestrictions);
  const ports = new Set<string>();
  if (options.calculation) ports.add("calculation");
  if (initial.sheets.some(sheet => !axisRestrictions.has(sheet.origin?.sheetId ?? sheet.id)) || !options.worksheetRestriction) ports.add("axis-edit");
  if (initial.sheets.some(sheet => !cellShiftRestrictions.has(sheet.origin?.sheetId ?? sheet.id)) || !options.worksheetRestriction) ports.add("cell-shift");
  if (!options.worksheetRestriction) ports.add("worksheet-edit");
  const localAuthor = Object.freeze({ id: uuidv4(), name: "本机编辑者", moderate: true });
  const commentActor = options.commentActor ?? (() => localAuthor);
  const workbook = await openWorkbookPublication(initial, options, assertWrite, commentActor, options.yieldDuringOpen);
  const { calculation } = workbook;
  if (calculation.supportsIteration()) ports.add("formula-iteration");
  if (calculation.supportsRecalculation()) ports.add("recalculation");
  if (calculation.supportsManualCalculation()) ports.add("calculation-mode");
  if (calculation.supportsDisplayPrecision()) ports.add("display-precision");
  let commands: ReturnType<typeof createWorkbookCommands>;
  try { commands = createWorkbookCommands(options.commands ?? {}, ports); }
  catch (error) {
    try { calculation.close(); } catch { /* Keep the command registration error. */ }
    throw error;
  }
  const lifecycle = createWorkbookEvents<void>();

  /** Throws once closure has begun. */
  function assertOpen(): void {
    if (!open) throw new WorkbookError("closed", "The workbook session is closed.");
  }

  /** @returns Whether the host currently permits edits. */
  function isEditable(): boolean { return open && (options.isEditable?.() ?? true); }

  /** @param ranges - Exact scopes to authorize. */
  function assertWrite(ranges: readonly WorkbookRange[]): void {
    assertOpen();
    if (!isEditable() || (ranges.length > 0 && options.authorizeWrite?.(ranges) === false)) {
      throw new WorkbookError("permission-denied", "The session does not have write permission for these ranges.");
    }
  }

  /** @param sheetId - Worksheet or its copy. @returns A source restriction on cell reordering. */
  function sortRestriction(sheetId: string): string | undefined {
    return sortRestrictions.get(workbook.store.worksheetIdentity(sheetId)?.origin?.sheetId ?? sheetId);
  }
  const inspect = createWorkbookCandidateInspector(workbook, options, assertWrite, commentActor, sortRestriction);

  const draftSource = createWorkbookDraftSource(workbook, options, {
    axisRestrictions, cellShiftRestrictions, sortRestrictions, freezeRestrictions, printLayoutRestrictions
  }, assertWrite, commentActor);
  const edits = createWorkbookSessionEdits({ local, workbook, options, draftSource, commands, inspect, assertOpen, enqueue, persist });

  /**
   * Reserves the session writer until the candidate and its calculation finish.
   * @param run - Serialized calculation read, edit or history work.
   * @returns Its independent outcome.
   */
  function enqueue<Result>(run: () => Promise<Result>): Promise<Result> {
    const result = tail.then(run);
    tail = result.then(() => {}, () => {});
    return result;
  }

  const reader = createWorkbookSessionReader(workbook, assertOpen, sortRestriction);
  const session: WorkbookSession = {
    id: workbook.store.id,
    dateSystem: workbook.dateSystem,
    get revision() { return workbook.revision; },
    isOpen: () => open,
    isEditable,
    commands() { assertOpen(); return commands.list(); },
    /** @returns Installed calculation options at the current revision. */
    calculationSettings() { assertOpen(); return workbook.calculationSettings(); },
    formulaFunctions(locale = "en-US") { assertOpen(); return calculation.formulaFunctions(locale); },
    conditionalPreviewMatches(sheetId, ruleId) { assertOpen(); return calculation.conditionalPreviewMatches(sheetId, ruleId); },
    conditionalThreshold(sheetId, ruleId, formula) { assertOpen(); return calculation.conditionalThreshold(sheetId, ruleId, formula); },
    commentActor() { assertOpen(); return commentActor(); },
    commentThreads() { assertOpen(); return workbook.commentThreads(); },
    /** @param target - Reading scope. @returns Discussions whose cell or region intersects the selection. */
    commentThreadsIn(target) { assertOpen(); validateWorkbookRange(target); return workbook.commentThreadsIn(target); },
    cellCommentAt(cell) { assertOpen(); validateWorkbookAddress(cell); return workbook.cellCommentAt(cell); },
    ...reader,
    /** @param target - Formula cell or input rectangle. @param settings - Direction and page at a known revision.
     * @returns Direct relationships read in the same lane as changes to the calculation. */
    traceFormula(target, settings) {
      const scope = { ...target };
      const options = { ...settings, revision: settings.revision ?? workbook.revision };
      return enqueue(() => reader.traceFormula(scope, options));
    },
    /** @param sheetId - Worksheet receiving a whole-axis insertion or deletion.
     * @returns The current restriction, including any native table still on that sheet. */
    axisRestriction(sheetId) {
      assertOpen();
      return axisRestrictions.get(workbook.store.worksheetIdentity(sheetId)?.origin?.sheetId ?? sheetId)
        ?? (workbook.appearance()?.sheets.get(sheetId)?.tables?.length ? "原生表仍依赖所在行列，请先将表转换为区域。" : undefined);
    },
    cellShiftRestriction(sheetId) {
      assertOpen();
      return cellShiftRestrictions.get(workbook.store.worksheetIdentity(sheetId)?.origin?.sheetId ?? sheetId);
    },
    sortRestriction(sheetId) {
      assertOpen();
      return sortRestriction(sheetId);
    },
    freezeRestriction(sheetId) {
      assertOpen();
      return freezeRestrictions.get(workbook.store.worksheetIdentity(sheetId)?.origin?.sheetId ?? sheetId);
    },
    printLayoutRestriction(sheetId) {
      assertOpen();
      return printLayoutRestrictions.get(workbook.store.worksheetIdentity(sheetId)?.origin?.sheetId ?? sheetId);
    },
    ...edits.methods,
    subscribe(listener) { assertOpen(); return workbook.subscribe(listener); },
    onClose(listener) { assertOpen(); return lifecycle.subscribe(listener); },
    /** @returns Layout and authored inputs bound to the current revision. */
    readPresentation() { return workbook.readPresentation(assertOpen); },
    snapshot() { assertOpen(); return workbook.snapshot(); },
    close() {
      if (!open) return tail;
      open = false;
      const closing = enqueue(async () => calculation.close());
      lifecycle.emit();
      lifecycle.clear();
      workbook.clearObservers();
      edits.close();
      return closing;
    }
  };
  return attachWorkbookJournal(Object.freeze(session), workbook, enqueue, assertOpen, edits.resetHistory, options,
    edits.beginStagedEdit, persist, edits.replacePublishedFill);
}
