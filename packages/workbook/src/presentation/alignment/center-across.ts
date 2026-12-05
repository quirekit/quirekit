import type { WorkbookCenteredTextRole, WorkbookCenteredTextSpan } from "./types";

/**
 * @param first - First column that the output or worksheet may read.
 * @param last - Last column within that authority.
 * @param start - First visible column. @param end - Last visible column.
 * @param role - Classification of a physical cell, including its effective format and occupancy.
 * @returns Centered text boxes intersecting the visible window, including offscreen anchors.
 */
export function workbookCenterAcrossSpans(first: number, last: number, start: number, end: number,
  role: (column: number) => WorkbookCenteredTextRole): readonly WorkbookCenteredTextSpan[] {
  const spans: WorkbookCenteredTextSpan[] = [];
  let column = start;
  // A left-edge continuation may belong to a value outside this window.
  while (column > first && role(column) === "blank") column--;
  if (column < start && role(column) !== "anchor") column = start;
  let anchor: number | undefined;
  for (; column <= last && (column <= end || anchor !== undefined); column++) {
    const cell = role(column);
    if (cell === "blank") continue;
    if (anchor !== undefined) spans.push({ startColumn: anchor, endColumn: column - 1 });
    anchor = cell === "anchor" && column <= end ? column : undefined;
  }
  if (anchor !== undefined) spans.push({ startColumn: anchor, endColumn: column - 1 });
  return spans;
}
