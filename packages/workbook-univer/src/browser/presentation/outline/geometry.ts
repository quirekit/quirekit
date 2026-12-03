import { workbookOutlineGroups, workbookOutlineSpanAt, type WorkbookAxisOutline,
  type WorkbookDimensionAxis, type WorkbookOutlineGroup } from "@quirekit/workbook";
import type { IRenderManagerService } from "@univerjs/preset-sheets-core";
import type { UniverGridWorkbook } from "../../types";
import { readGridHeadingPanes } from "../viewport/headings";
import type { WorkbookGridOutlineAxis, WorkbookGridOutlineFragment } from "./types";

const laneSize = 18;

/** @param model - Current workbook outline. @param axis - Worksheet dimension.
 * @returns Outline controls indexed by depth with hidden descendant toggles omitted. */
export function indexGridOutline(model: WorkbookAxisOutline | undefined, axis: WorkbookDimensionAxis) {
  const groups = workbookOutlineGroups(model);
  const depth = groups.at(-1)?.level ?? 0;
  if (!depth) return;
  const levels = depth + 1;
  const byLevel: WorkbookOutlineGroup[][] = Array.from({ length: depth }, () => []);
  for (const group of groups) byLevel[group.level - 1]!.push(group);
  const visible = byLevel.map((entries, index) => entries.filter(({ first }) =>
    !byLevel.slice(0, index).some(ancestor => workbookOutlineSpanAt(ancestor, first)?.collapsed)));
  const currentLevel = Array.from({ length: levels }, (_, index) => index + 1)
    .find(level => groups.every(group => group.collapsed === (group.level >= level)));
  return { axis, thickness: levels * laneSize, levels, currentLevel, visible, summaryBefore: model!.summaryBefore };
}

/** @param groups - Nonoverlapping groups at one depth. @param from - Lower index to search.
 * @param skip - Whether the group's projected end precedes the requested pixel.
 * @returns First possible visible group. */
function lowerGroup(groups: readonly WorkbookOutlineGroup[], from: number, skip: (group: WorkbookOutlineGroup) => boolean): number {
  let end = groups.length;
  while (from < end) {
    const middle = (from + end) >>> 1;
    if (skip(groups[middle]!)) from = middle + 1;
    else end = middle;
  }
  return from;
}

/** @param profile - Indexed outline of the active axis.
 * @param grid - Native canvas workbook. @param renderer - Active render unit. @param offset - Position of the canvas along the host axis.
 * @returns Visible parts projected through the same heading panes as native pointer hits. */
export function projectGridOutlineAxis(profile: NonNullable<ReturnType<typeof indexGridOutline>>, grid: UniverGridWorkbook,
  renderer: Exclude<ReturnType<IRenderManagerService["getRenderUnitById"]>, void | null | undefined>, offset: number): WorkbookGridOutlineAxis {
  const { axis, thickness, levels, currentLevel, visible, summaryBefore } = profile;
  const fragments: WorkbookGridOutlineFragment[] = [];
  const canvas = renderer.engine.getCanvasElement();
  const skeleton = grid.getActiveSheet().getSkeleton();
  if (!canvas || !skeleton) return { axis, thickness, levels, currentLevel, fragments };
  const byRow = axis === "row";
  const { scene } = renderer;
  const { scaleX, scaleY } = scene.getAncestorScale();
  const scale = byRow ? scaleY : scaleX;
  const { ySplit, xSplit } = skeleton.worksheet.getFreeze();
  const sizes = byRow ? skeleton.rowHeightAccumulation : skeleton.columnWidthAccumulation;
  const header = byRow ? skeleton.columnHeaderHeightAndMarginTop : skeleton.rowHeaderWidthAndMarginLeft;

  /** @param index - Logical row or column. @returns Its leading edge before scroll and zoom. */
  const leading = (index: number) => (sizes[index - 1] ?? 0) + header;
  /** @param group - Group to render. @returns Its summary index in the installed worksheet. */
  const anchor = (group: WorkbookOutlineGroup) => summaryBefore ? Math.max(0, group.first - 1) : Math.min(sizes.length - 1, group.last + 1);
  /** @param group - Group to render. @returns Upper sheet-space bound including its summary. */
  const ending = (group: WorkbookOutlineGroup) => leading(Math.min(sizes.length, Math.max(group.last, anchor(group)) + 1));

  for (const [pane, { first, end, start, trailing, scroll }] of readGridHeadingPanes(scene, canvas, axis,
    byRow ? ySplit : xSplit, sizes.length).entries()) {
    const minimum = start / scale + scroll, maximum = trailing / scale + scroll;
    for (const groups of visible) {
      let index = lowerGroup(groups, 0, group => ending(group) < minimum);
      while (index < groups.length) {
        const group = groups[index]!;
        const summary = anchor(group);
        if (leading(Math.min(group.first, summary)) > maximum) break;
        const head = Math.max(first, group.first), tail = Math.min(end - 1, group.last);
        const from = Math.max(start, (leading(head) - scroll) * scale);
        const to = Math.min(trailing, (leading(tail + 1) - scroll) * scale);
        const center = ((leading(summary) + leading(summary + 1)) / 2 - scroll) * scale;
        const at = summary >= first && summary < end && center >= start - 1 && center <= trailing + 1
          ? offset + Math.max(start + 7, Math.min(trailing - 7, center)) : undefined;
        const guide = tail >= head && to > from + 1;
        if (guide || at !== undefined) fragments.push({ group, pane, ...(guide && { start: offset + from, end: offset + to }),
          ...(at !== undefined && { marker: at }) });
        // A run of fully hidden positions can stack many summaries at one pixel. Draw the first control there.
        const edge = ending(group);
        index = edge <= leading(Math.min(group.first, summary))
          ? lowerGroup(groups, index + 1, next => ending(next) <= edge) : index + 1;
      }
    }
  }
  return { axis, thickness, levels, currentLevel, fragments };
}
