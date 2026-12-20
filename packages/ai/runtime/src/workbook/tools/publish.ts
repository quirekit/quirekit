import { WorkbookValidationError, type WorkbookCandidate, type WorkbookReceipt } from "@quirekit/workbook";
import type { QuireDocumentSdkEnginePorts } from "../../document-sdk/shell";
import type { QuireDocumentToolContext, QuireDocumentToolResult } from "../../document-tools";
import { presentWorkbookTableEffects } from "../assembly";
import { presentWorkbookCleanupEffects } from "../cleanup";
import { presentWorkbookConditionalChanges } from "../conditional";
import { presentWorkbookAxisSplices } from "../layout/axes";
import { presentWorkbookDimensions } from "../layout/dimensions";
import { presentWorkbookMergeChanges } from "../merge";
import { presentWorkbookCheckboxes } from "../presentation/checkboxes";
import { workbookCommentChangeReferences } from "../presentation/comments";
import { presentWorkbookPivotChanges } from "../presentation/pivots";
import { presentWorkbookSortChanges } from "../presentation/sorts";
import { presentWorkbookStructuredTableChanges } from "../presentation/tables";
import { presentWorkbookCandidate } from "../review/candidate";
import type { createWorkbookReviews } from "../review/queue";
import { requireCurrentWorkbook } from "../target";
import { presentWorkbookAnalysisCharts } from "../tasks/chart";
import { presentWorkbookFormulaResults } from "../tasks/formula";
import { presentWorkbookAnalysisReports } from "../tasks/report";
import { requireWorkbookTaskCandidate } from "../tasks/scope";
import { presentWorkbookWrapChanges } from "../tasks/wrap";
import { presentWorkbookValidationChanges, presentWorkbookValidationWarning } from "../validation";
import type { QuireAiWorkbookPort, QuireAiWorkbookSdkOptions, WorkbookAiRequest } from "../types";

/** @param workbook - Publication authority. @param options - Current AI authorization.
 * @param reviews - Shared approval lifecycle. @param receipt - Canonical SDK receipt publisher.
 * @returns Publication for a one-call or staged workbook candidate. */
export function createWorkbookEditPublisher(
  workbook: QuireAiWorkbookPort, options: QuireAiWorkbookSdkOptions,
  reviews: ReturnType<typeof createWorkbookReviews>, receipt: QuireDocumentSdkEnginePorts["receipt"]
) {
  /** @param candidate - Native candidate to submit. @param request - Original target and revision.
   * @param authoredComments - Comment bodies this request supplied. @param context - Operation and lifetime.
   * @param validationWarning - Advisory diagnostics from the final draft checkpoint.
   * @returns The actual disposition of the candidate. */
  return async function publish(candidate: WorkbookCandidate, request: WorkbookAiRequest, authoredComments: ReadonlySet<string>,
    context: Pick<QuireDocumentToolContext, "callId" | "signal">, validationWarning?: WorkbookValidationError): Promise<QuireDocumentToolResult> {
    const hasChanges = candidate.changedCells > 0
      || Boolean(candidate.axisSplices?.length || candidate.axisMoves?.length || candidate.cellShifts?.length || candidate.worksheetChanges?.length || candidate.sortedRanges?.length || candidate.sortedColumnRanges?.length
        || candidate.filterEffects?.length || candidate.sortChanges?.length || candidate.viewChanges?.length || candidate.dimensionChanges?.length
        || candidate.chartChanges?.length || candidate.pictureChanges?.length || candidate.shapeChanges?.length || candidate.pivotChanges?.length || candidate.structuredTableChanges?.length
        || candidate.mergeChanges?.length || candidate.checkboxChanges?.length || candidate.definedNameChanges?.length
        || candidate.commentChanges?.length || candidate.validationChanges?.length || candidate.conditionalFormatChanges?.length || candidate.cleanupEffects?.length
        || candidate.tableAssemblyEffects?.length || candidate.mergeAutoRefreshChanges?.length || candidate.calculationSettingsChange || candidate.recalculation);
    /** @returns The detached preview and the latest committed worksheet names. */
    const review = async () => {
      const directory = workbook.directory();
      const names = new Map(directory.sheets.map(sheet => [sheet.id, sheet.name]));
      const preview = presentWorkbookCandidate(workbook.id, names, candidate, authoredComments, workbook.dateSystem,
        directory.definedNames, directory.shapes, options);
      const caller = { signal: context.signal, authorize: options.authorizeRead };
      const changes = options.task?.kind === "analysis" ? [
        ...presentWorkbookAnalysisCharts(workbook, candidate),
        ...await presentWorkbookAnalysisReports(workbook, candidate, caller)
      ] : options.task?.kind === "formula" ? await presentWorkbookFormulaResults(workbook, candidate, options.task.destination, caller)
        : options.task?.kind === "wrap" ? presentWorkbookWrapChanges(names, candidate) : undefined;
      for (const change of candidate.worksheetChanges ?? []) if (change.after) names.set(change.sheetId, change.after.name);
      return { preview: changes ? { ...preview, changes } : preview, names };
    };
    /** A private sort can change while a review is open without advancing the workbook revision. */
    const assertCurrent = () => requireCurrentWorkbook(workbook, request);
    assertCurrent();
    requireWorkbookTaskCandidate(options.task, candidate);
    if (hasChanges && (validationWarning || candidate.risk === "policy" || options.task !== undefined || options.authorizationMode?.() === "request-approval")) {
      const { preview, names } = await review();
      const decision = await reviews.wait(validationWarning ? presentWorkbookValidationWarning(preview, validationWarning, names) : preview, context.signal, assertCurrent);
      if (decision === "rejected") return { value: { status: "rejected" }, summary: "The workbook changes were rejected." };
    }
    /** @returns Whether both the read grant and any private selection are still current at the write boundary. */
    const authorize = () => options.authorizeRead?.() !== false && (request.view?.isCurrent() ?? true);
    assertCurrent();
    const commitOptions = { signal: context.signal, authorize,
      ...(validationWarning && { acceptValidationWarnings: true }) };
    let committed: WorkbookReceipt;
    try { committed = await workbook.commit(candidate.id, commitOptions); }
    catch (error) {
      if (!(error instanceof WorkbookValidationError) || error.code !== "validation-warning") throw error;
      assertCurrent();
      const { preview, names } = await review();
      const decision = await reviews.wait(presentWorkbookValidationWarning(preview, error, names), context.signal, assertCurrent);
      if (decision === "rejected") return { value: { status: "rejected" }, summary: "The user declined the data validation warning." };
      assertCurrent();
      committed = await workbook.commit(candidate.id, { ...commitOptions, acceptValidationWarnings: true });
    }
    const changed = committed.revision !== committed.baseRevision;
    if (changed) {
      receipt({
        toolCallId: context.callId, capabilityId: "quire.ai.workbook-edit", mode: "direct",
        target: { kind: "workbook-ranges", id: workbook.id },
        sourceDocumentRevision: String(committed.baseRevision), documentRevision: String(committed.revision)
      });
    }
    const worksheets = committed.worksheetChanges?.length ?? 0;
    const axes = committed.axisSplices?.length ?? 0;
    const moves = committed.axisMoves?.length ?? 0;
    const shifts = committed.cellShifts?.length ?? 0;
    const sorts = (committed.sortedRanges?.length ?? 0) + (committed.sortedColumnRanges?.length ?? 0);
    const filters = committed.filterEffects?.length ?? 0;
    const views = committed.viewChanges?.length ?? 0;
    const charts = committed.chartChanges?.length ?? 0;
    const pictures = committed.pictureChanges?.length ?? 0;
    const shapes = committed.shapeChanges?.length ?? 0;
    const names = committed.definedNameChanges?.length ?? 0;
    const { axisSplices, dimensionChanges, mergeChanges, validationChanges, checkboxChanges, conditionalFormatChanges, cleanupEffects,
      tableAssemblyEffects, pivotChanges, structuredTableChanges, commentChanges, sortChanges, ...published } = committed;
    const savedSorts = presentWorkbookSortChanges(sortChanges);
    const dimensions = presentWorkbookDimensions(dimensionChanges);
    const validation = presentWorkbookValidationChanges(validationChanges);
    const checkboxes = presentWorkbookCheckboxes(checkboxChanges);
    const conditional = presentWorkbookConditionalChanges(conditionalFormatChanges);
    const merges = presentWorkbookMergeChanges(mergeChanges);
    const pivots = presentWorkbookPivotChanges(pivotChanges);
    const tables = presentWorkbookStructuredTableChanges(structuredTableChanges);
    const comments = workbookCommentChangeReferences(commentChanges);
    const structure = [
      ...(worksheets ? [`${worksheets} worksheet operation${worksheets === 1 ? "" : "s"}`] : []),
      ...(axes ? [`${axes} row or column operation${axes === 1 ? "" : "s"}`] : []),
      ...(moves ? [`${moves} row or column move${moves === 1 ? "" : "s"}`] : []),
      ...(shifts ? [`${shifts} regional cell shift${shifts === 1 ? "" : "s"}`] : []),
      ...(sorts ? [`${sorts} range sort${sorts === 1 ? "" : "s"}`] : []),
      ...(savedSorts.count ? [`${savedSorts.count} saved sort change${savedSorts.count === 1 ? "" : "s"}`] : []),
      ...(filters ? [`${filters} worksheet filter change${filters === 1 ? "" : "s"}`] : []),
      ...(views ? [`${views} worksheet view change${views === 1 ? "" : "s"}`] : []),
      ...(dimensions.count ? [`${dimensions.count} row or column dimension change${dimensions.count === 1 ? "" : "s"}`] : []),
      ...(charts ? [`${charts} chart change${charts === 1 ? "" : "s"}`] : []),
      ...(pictures ? [`${pictures} floating picture change${pictures === 1 ? "" : "s"}`] : []),
      ...(shapes ? [`${shapes} shape change${shapes === 1 ? "" : "s"}`] : []),
      ...(pivots.count ? [`${pivots.count} PivotTable change${pivots.count === 1 ? "" : "s"}`] : []),
      ...(tables.count ? [`${tables.count} structured table change${tables.count === 1 ? "" : "s"}`] : []),
      ...(comments.count ? [`${comments.count} comment change${comments.count === 1 ? "" : "s"}`] : []),
      ...(names ? [names + " defined name change" + (names === 1 ? "" : "s")] : []),
      ...(committed.calculationSettingsChange ? ["workbook calculation settings"] : []),
      ...(cleanupEffects?.length ? [`${cleanupEffects.length} data cleanup operations`] : []),
      ...(tableAssemblyEffects?.length ? [`${tableAssemblyEffects.length} table assembly operations`] : []),
      ...(committed.mergeAutoRefreshChanges?.length ? [`${committed.mergeAutoRefreshChanges.length} automatic merge setting change(s)`] : []),
      ...(validationChanges?.length ? [`${validation.addedCount + validation.removedCount} data validation area changes`] : []),
      ...(checkboxChanges?.length ? [`${checkboxes.addedCount + checkboxes.removedCount} checkbox area changes`] : []),
      ...(conditionalFormatChanges?.length ? [`conditional formatting changes on ${conditionalFormatChanges.length} worksheet(s)`] : []),
      ...(merges.addedCount ? [`${merges.addedCount} merged range${merges.addedCount === 1 ? "" : "s"}`] : []),
      ...(merges.removedCount ? [`${merges.removedCount} split range${merges.removedCount === 1 ? "" : "s"}`] : [])
    ];
    const summary = committed.recalculation
      ? `Recalculated ${committed.recalculation.formulaCount} formula(s) in workbook revision ${committed.revision}.`
      : changed
      ? structure.length > 0
        ? `Applied ${structure.join(" and ")} and updated ${committed.changedCells} cells in workbook revision ${committed.revision}.`
        : `Updated ${committed.changedCells} cells in workbook revision ${committed.revision}.`
      : "The workbook already has the requested values.";
    return { value: { status: changed ? "committed" : "unchanged",
      receipt: { ...published, ...(axisSplices && { axisSplices: presentWorkbookAxisSplices(axisSplices) }),
        ...(mergeChanges && { mergeChanges: merges }), ...(validationChanges && { validationChanges: validation }),
        ...(savedSorts.count && { sortChanges: savedSorts.entries, sortChangeCount: savedSorts.count }),
        ...(dimensionChanges && { dimensions }),
        ...(pivots.count && { pivotChanges: pivots.entries, pivotChangeCount: pivots.count }),
        ...(tables.count && { structuredTableChanges: tables.entries, structuredTableChangeCount: tables.count }),
        ...(comments.count && { commentChanges: comments.entries, commentChangeCount: comments.count }),
        ...(checkboxChanges && { checkboxes }),
        ...(conditionalFormatChanges && { conditionalFormatChanges: conditional }),
        ...(cleanupEffects && { cleanupEffects: presentWorkbookCleanupEffects(cleanupEffects) }),
        ...(tableAssemblyEffects && { tableAssemblyCount: tableAssemblyEffects.length,
          tableAssemblyEffects: presentWorkbookTableEffects(tableAssemblyEffects, new Map(workbook.directory().sheets.map(sheet => [sheet.id, sheet.name]))) })
      } }, summary };
  };
}
