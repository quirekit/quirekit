import { LifecycleService, LifecycleStages, type IDisposable, type IRange, type IScale, type Univer } from "@univerjs/core";
import type { FUniver } from "@univerjs/core/facade";
import { SheetExtension, type IDrawInfo, type SpreadsheetSkeleton, type UniverRenderingContext } from "@univerjs/preset-sheets-core";
import { workbookImagePresentation, type WorkbookSession } from "@quirekit/workbook";
import { filter, take } from "rxjs";
import { invalidateGridPixels } from "../refresh";

/** Tiles a single local raster under the cells of the active worksheet. */
class GridWorksheetBackground extends SheetExtension {
  override uKey = "quirekit-worksheet-background";
  override viewportCacheReusable = true;
  // Univer's background phase also runs under repaired merge and gridline clips.
  override type: SheetExtension["type"] = 0;
  override Z_INDEX = 1;
  private requested: string | undefined;
  private bitmap: ImageBitmap | undefined;
  private patterns = new WeakMap<UniverRenderingContext, CanvasPattern>();
  private decoded: string | undefined;
  private pending = false;
  private disposed = false;

  /** @param workbook - Image and worksheet view authority. @param invalidate - Refresh all native viewports. */
  constructor(private readonly workbook: WorkbookSession, private readonly invalidate: () => void) { super(); }

  /** @param ctx - Pane-clipped worksheet-space context. @param _scale - Already applied by Univer.
   * @param skeleton - Physical cell edges. @param _diff - Grid damage. @param info - Visible or repaired ranges. */
  override draw(ctx: UniverRenderingContext, _scale: IScale, skeleton: SpreadsheetSkeleton, _diff?: IRange[], info?: IDrawInfo): void {
    if (this.disposed || !info?.viewRanges.length) return;
    const id = this.workbook.worksheetView(skeleton.worksheet.getSheetId()).backgroundAssetId;
    if (id !== this.requested) {
      this.bitmap?.close();
      this.bitmap = undefined;
      this.patterns = new WeakMap();
      this.decoded = undefined;
      this.requested = id;
    }
    if (!this.bitmap) {
      if (id && this.decoded !== id && !this.pending) void this.decode(id);
      return;
    }

    // Use the worksheet origin for both frozen and scrolling panes so tile phase follows cells at any zoom.
    const pattern = this.patterns.get(ctx) ?? ctx.createPattern(this.bitmap, "repeat");
    if (!pattern) return;
    this.patterns.set(ctx, pattern);
    ctx.save();
    try {
      ctx.fillStyle = pattern;
      for (const range of info.viewRanges) {
        const first = skeleton.getNoMergeCellWithCoordByIndex(range.startRow, range.startColumn, false);
        const last = skeleton.getNoMergeCellWithCoordByIndex(range.endRow, range.endColumn, false);
        ctx.fillRect(first.startX, first.startY, last.endX - first.startX, last.endY - first.startY);
      }
    } finally { ctx.restore(); }
  }

  /** @param id - Raster requested by the current viewport. */
  private async decode(id: string): Promise<void> {
    this.pending = true;
    try {
      const record = this.workbook.imageAsset(id);
      if (!record) return;
      const asset = workbookImagePresentation(record);
      const bitmap = await createImageBitmap(new Blob([asset.bytes()], { type: asset.mimeType }));
      if (this.disposed || this.requested !== id) bitmap.close();
      else this.bitmap = bitmap;
    } catch { /* Keep the editable grid available when a retained raster cannot be decoded. */ }
    finally {
      this.pending = false;
      if (!this.disposed) {
        this.decoded = id;
        this.invalidate();
      }
    }
  }

  /** Releases the active tile and discards an in-flight decode on completion. */
  override dispose(): void {
    this.disposed = true;
    this.bitmap?.close();
    this.bitmap = undefined;
    super.dispose();
  }
}

/** @param univer - Mounted grid. @param api - Native extension API. @param unitId - Browser workbook.
 * @param workbook - Authoritative worksheet content and saved views. */
export function mountGridWorksheetBackground(univer: Univer, api: FUniver, unitId: string, workbook: WorkbookSession): void {
  const layer = new GridWorksheetBackground(workbook, () => invalidateGridPixels(univer, unitId));
  let registration: IDisposable | undefined;
  const lifecycle = univer.__getInjector().get(LifecycleService);
  const ready = lifecycle.lifecycle$.pipe(filter(stage => stage >= LifecycleStages.Rendered), take(1)).subscribe(() => {
    registration = api.registerSheetMainExtension(unitId, layer);
    invalidateGridPixels(univer, unitId);
  });
  univer.onDispose(() => {
    ready.unsubscribe();
    registration?.dispose();
    layer.dispose();
  });
}
