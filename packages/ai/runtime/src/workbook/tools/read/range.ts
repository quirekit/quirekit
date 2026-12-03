import { formatWorkbookColumn, WorkbookError, type WorkbookRange } from "@quirekit/workbook";
import type { Static } from "typebox";
import { presentWorkbookCleanupPreview } from "../../cleanup";
import { presentWorkbookConditionalFormat } from "../../conditional";
import { queryWorkbookOutline } from "../../layout/outline";
import { queryWorkbookComments } from "../../presentation/comments";
import { issueWorkbookRange } from "../../target";
import type { QuireAiWorkbookPort, WorkbookAiRequest } from "../../types";
import { presentWorkbookValidation } from "../../validation";
import { boundWorkbookPage, presentWorkbookCell, presentWorkbookRange } from "../../view";
import { readWorkbookData, readWorkbookSource as readSource } from "../data";
import type { workbookQueries } from "../query-schema";
import type { WorkbookImmediateQuery } from "./types";

/** @param workbook - Captured published or staged view. @param request - Request owning the range references.
 * @param range - Resolved, current rectangle. @param query - Validated synchronous query.
 * @returns The same bounded read result before adding the invocation's metadata. */
export function readWorkbookImmediateQuery(workbook: QuireAiWorkbookPort, request: WorkbookAiRequest, range: WorkbookRange,
  query: WorkbookImmediateQuery): object {
  if (query.op === "readRange") return readRange(workbook, request, range, query.params ?? {});
  if (query.op === "cellComments") {
    if (!workbook.commentThreads) throw new WorkbookError("command-unavailable", "Cell comments are unavailable in this workbook.");
    const { offset = 0, limit = 12, threadId } = query.params ?? {};
    return { revision: request.revision, source: readSource(workbook, range),
      ...queryWorkbookComments(workbook.commentThreads(), range, offset, Math.min(limit, 24), threadId) };
  }
  if (query.op === "previewDataCleanup") {
    if (!workbook.previewDataCleanup) throw new WorkbookError("command-unavailable", "Cleanup previews are unavailable in this workbook.");
    const preview = workbook.previewDataCleanup(range, query.params);
    return { revision: request.revision, ...presentWorkbookCleanupPreview(preview),
      source: readSource(workbook, range), output: readSource(workbook, preview.output) };
  }
  if (query.op === "dataValidations") {
    if (!workbook.dataValidations) throw new WorkbookError("command-unavailable", "Data-validation queries are unavailable in this workbook.");
    const matches = workbook.dataValidations(range.sheetId, range);
    const offset = query.params?.offset ?? 0, limit = Math.min(query.params?.limit ?? 30, 50);
    const validations = matches.slice(offset, offset + limit).map(rule => ({
      ...presentWorkbookValidation(rule), ref: issueWorkbookRange(request, rule.range)
    }));
    const following = offset + validations.length;
    const page = boundWorkbookPage(validations, offset, following < matches.length ? following : null);
    return { revision: request.revision, source: readSource(workbook, range), validationCount: matches.length,
      validations: page.entries, nextOffset: page.nextOffset };
  }
  if (query.op === "outlineGroups") {
    if (!workbook.worksheetOutline) throw new WorkbookError("command-unavailable", "Outline queries are unavailable in this workbook.");
    const matches = queryWorkbookOutline(workbook.worksheetOutline(range.sheetId), range, query.params?.axis);
    const offset = query.params?.offset ?? 0, limit = Math.min(query.params?.limit ?? 20, 50);
    const entries = matches.slice(offset, offset + limit);
    const following = offset + entries.length;
    const page = boundWorkbookPage(entries, offset, following < matches.length ? following : null);
    return { revision: request.revision, source: readSource(workbook, range), groupCount: matches.length,
      groups: page.entries, nextOffset: page.nextOffset };
  }
  if (query.op === "conditionalFormats") {
    if (!workbook.conditionalFormats) throw new WorkbookError("command-unavailable", "Conditional format queries are unavailable in this workbook.");
    const priorities = new Map(workbook.conditionalFormats(range.sheetId).map(({ id }, index) => [id, index + 1]));
    const rules = workbook.conditionalFormats(range.sheetId, range);
    const offset = query.params?.offset ?? 0, limit = Math.min(query.params?.limit ?? 20, 50);
    const entries = rules.slice(offset, offset + limit).map(rule => presentWorkbookConditionalFormat(rule, priorities.get(rule.id)!));
    const following = offset + entries.length;
    const page = boundWorkbookPage(entries, offset, following < rules.length ? following : null);
    return { revision: request.revision, source: readSource(workbook, range), ruleCount: rules.length,
      rules: page.entries, nextOffset: page.nextOffset };
  }
  if (query.op === "duplicateFrequencies") {
    if (!workbook.duplicateFrequencies) throw new WorkbookError("command-unavailable", "Duplicate frequencies are unavailable in this workbook.");
    const { groups, nextOffset, ...counts } = workbook.duplicateFrequencies(range, query.params);
    const entries = groups.map(({ value, count, first }) => {
      const cell = presentWorkbookCell({ ...first, input: null, result: { status: "value", value } }, false);
      return { first: cell.address, value: cell.value, ...(cell.truncated && { truncated: true }), count };
    });
    const page = boundWorkbookPage(entries, query.params?.offset ?? 0, nextOffset);
    return { revision: request.revision, source: readSource(workbook, range), ...counts,
      groups: page.entries, nextOffset: page.nextOffset };
  }
  if (query.op === "mergedRanges") {
    if (!workbook.mergedRanges) throw new WorkbookError("command-unavailable", "Merged range queries are unavailable in this workbook.");
    const matches = workbook.mergedRanges(range.sheetId, range);
    const offset = query.params?.offset ?? 0, limit = Math.min(query.params?.limit ?? 30, 50);
    const merges = matches.slice(offset, offset + limit).map(merge => ({
      ...presentWorkbookRange(merge), anchor: formatWorkbookColumn(merge.startColumn) + (merge.startRow + 1),
      ref: issueWorkbookRange(request, merge)
    }));
    const following = offset + merges.length;
    const page = boundWorkbookPage(merges, offset, following < matches.length ? following : null);
    return { revision: request.revision, source: readSource(workbook, range), mergeCount: matches.length,
      merges: page.entries, nextOffset: page.nextOffset };
  }
  if (query.op === "checkboxRanges") {
    if (!workbook.checkboxRanges) throw new WorkbookError("command-unavailable", "Checkbox queries are unavailable in this workbook.");
    const matches = workbook.checkboxRanges(range.sheetId, range);
    const offset = query.params?.offset ?? 0, limit = Math.min(query.params?.limit ?? 30, 50);
    const entries = matches.slice(offset, offset + limit).map(area => presentWorkbookRange({
      sheetId: area.sheetId, startRow: Math.max(area.startRow, range.startRow), endRow: Math.min(area.endRow, range.endRow),
      startColumn: Math.max(area.startColumn, range.startColumn), endColumn: Math.min(area.endColumn, range.endColumn)
    }));
    const following = offset + entries.length;
    const page = boundWorkbookPage(entries, offset, following < matches.length ? following : null);
    return { revision: request.revision, source: readSource(workbook, range), checkboxCount: matches.length,
      checkboxes: page.entries, nextOffset: page.nextOffset };
  }
  return readWorkbookData(workbook, range, query);
}

/**
 * @param workbook - Query authority.
 * @param request - Captured request to own the range reference.
 * @param range - Requested rectangle.
 * @param options - Pagination controls.
 * @returns A compact page of typed cells and a reusable range reference.
 */
export function readRange(
  workbook: QuireAiWorkbookPort, request: WorkbookAiRequest, range: WorkbookRange,
  options: Static<typeof workbookQueries.readRange.params>
) {
  return { ...readWorkbookData(workbook, range, { op: "readRange", params: options }),
    target: presentWorkbookRange(range), ref: issueWorkbookRange(request, range) };
}
