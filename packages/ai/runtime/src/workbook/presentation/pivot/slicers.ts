import { workbookDrawingAnchorRange, type WorkbookPivotSummary, type WorkbookPivotTable } from "@quirekit/workbook";
import { boundedText, presentWorkbookRange } from "../../view";

/** @param table - PivotTable catalog entry. @returns Bounded connections and visible placement for each owned slicer. */
export function presentWorkbookPivotSlicers(table: WorkbookPivotTable | WorkbookPivotSummary) {
  return (table.slicers ?? []).slice(0, 8).map(({ id, field, reports, views }) => ({
    id, field, reportIds: reports.slice(0, 16), reportCount: reports.length, viewCount: views.length,
    views: views.slice(0, 8).map(({ id, anchor, caption }) => ({
      id, ...presentWorkbookRange(workbookDrawingAnchorRange(anchor)), ...(caption && { caption: boundedText(caption, 80) })
    }))
  }));
}

/** @param before - PivotTable before the change. @param after - Candidate. @param names - Worksheet captions.
 * @returns A concise review statement about the visible controls and their connections. */
export function describeWorkbookPivotSlicers(before: WorkbookPivotTable | null, after: WorkbookPivotTable | null,
  names: ReadonlyMap<string, string>): string {
  const earlier = new Map((before?.slicers ?? []).map(group => [group.id, group]));
  const changes = (after?.slicers ?? []).flatMap(group => {
    const prior = earlier.get(group.id);
    earlier.delete(group.id);
    if (JSON.stringify(prior) === JSON.stringify(group)) return [];
    const field = boundedText(after!.cache.fields[group.field]!, 60);
    const places = group.views.slice(0, 4).map(({ anchor }) => {
      const { sheetId, range } = presentWorkbookRange(workbookDrawingAnchorRange(anchor));
      return `"${names.get(sheetId) ?? sheetId}" ${range}`;
    });
    const count = group.reports.length === 1 ? "1 PivotTable" : `${group.reports.length} PivotTables`;
    return [`${prior ? "Update" : "Add"} slicer for "${field}" at ${places.join(", ")} linked to ${count}.`];
  });
  for (const { field } of earlier.values()) changes.push(`Remove slicer for "${boundedText(before!.cache.fields[field]!, 60)}".`);
  return changes.length ? " " + changes.slice(0, 4).join(" ") : "";
}
