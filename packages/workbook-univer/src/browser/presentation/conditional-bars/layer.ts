import { getIntersectRange, Range, Rectangle, type IRange, type IScale } from "@univerjs/core";
import { SheetExtension, type SpreadsheetSkeleton, type UniverRenderingContext } from "@univerjs/preset-sheets-core";
import type { WorkbookAddress, WorkbookConditionalBarDrawing, WorkbookRange } from "@quirekit/workbook";
import { gridDataBarFade, projectGridDataBar } from "./geometry";

/** Draws workbook data bars below native cell text, with the current pane and cell metrics. */
export class GridConditionalBars extends SheetExtension {
  override uKey = "quirekit-conditional-data-bars";
  override viewportCacheReusable = true;
  override Z_INDEX = 35;

  /** @param regions - Published rectangles owning a data bar. @param drawing - Bar for a numerical cell at that revision. */
  constructor(private readonly regions: (window: WorkbookRange) => readonly WorkbookRange[] | undefined,
    private readonly drawing: (address: WorkbookAddress) => WorkbookConditionalBarDrawing | undefined) {
    super();
  }

  /** @param context - Canvas already clipped and transformed into one worksheet pane.
   * @param _scale - Active pane scale. @param skeleton - Native cell geometry.
   * @param diff - Physical worksheet regions affected by this paint pass. */
  override draw(context: UniverRenderingContext, _scale: IScale, skeleton: SpreadsheetSkeleton, diff: IRange[]): void {
    const { worksheet, rowColumnSegment } = skeleton;
    if (!worksheet) return;
    const sheetId = worksheet.getSheetId();
    const windows = diff?.length ? diff : [rowColumnSegment];
    const targets: IRange[] = [];
    for (const window of windows) {
      const coverage = this.regions({ ...window, sheetId });
      if (!coverage) return;
      for (const rule of coverage) {
        const visible = getIntersectRange(window, rule);
        if (visible) targets.push(visible);
      }
      // A merged cell can be visible while the anchor that owns its rule is outside this pane.
      if (worksheet.getMergeData().length) for (const merge of worksheet.getMergedCellRange(window.startRow, window.startColumn, window.endRow, window.endColumn)) {
        if (!this.regions({ sheetId, startRow: merge.startRow, endRow: merge.startRow, startColumn: merge.startColumn, endColumn: merge.startColumn })?.length) continue;
        const visible = getIntersectRange(window, merge);
        if (visible) targets.push(visible);
      }
    }
    if (!targets.length) return;
    const paintedMerges = new Set<string>();
    context.save();
    try {
      for (const target of targets.length > 1 ? Rectangle.mergeRanges(targets) : targets) {
        Range.foreach(target, (row, col) => {
          if (!worksheet.getRowVisible(row) || !worksheet.getColVisible(col)) return;
          const cell = skeleton.getCellWithCoordByIndex(row, col, false);
          const merged = cell.isMerged || cell.isMergedMainCell;
          const rect = merged ? cell.mergeInfo : cell;
          if (merged) {
            const key = cell.mergeInfo.startRow + ":" + cell.mergeInfo.startColumn;
            if (paintedMerges.has(key)) return;
            paintedMerges.add(key);
          }
          const bar = this.drawing({ sheetId, row: merged ? cell.mergeInfo.startRow : row,
            column: merged ? cell.mergeInfo.startColumn : col });
          if (bar) paintBar(context, rect, bar);
        });
      }
    } finally { context.restore(); }
  }
}

/** @param context - Native worksheet-space drawing context. @param rect - Cell or merge bounds in that space.
 * @param bar - Cell-relative drawing from the published workbook. */
function paintBar(context: UniverRenderingContext, rect: { startX: number; endX: number; startY: number; endY: number },
  bar: WorkbookConditionalBarDrawing): void {
  const geometry = projectGridDataBar({ x: rect.startX, y: rect.startY, width: rect.endX - rect.startX, height: rect.endY - rect.startY }, bar);
  if (geometry?.fill) {
    const { x, y, width, height } = geometry.fill;
    const right = x + width;
    context.fillStyle = bar.color;
    if (bar.gradient) {
      const fill = context.createLinearGradient(bar.reversed ? right : x, y, bar.reversed ? x : right, y);
      fill.addColorStop(0, bar.color);
      fill.addColorStop(1, bar.color + gridDataBarFade);
      context.fillStyle = fill;
    }
    context.fillRect(x, y, width, height);
  }
  if (geometry?.axis) {
    const { x, y, height } = geometry.axis;
    context.fillStyle = bar.axisColor;
    for (let offset = 0; offset < height; offset += 4) context.fillRect(x, y + offset, 1, Math.min(2, height - offset));
  }
}
