import { drawingFrameRotation, type DrawingFrame } from "@quirekit/drawing-geometry";
import type { IRange, IScale } from "@univerjs/core";
import { SheetExtension, type IDrawInfo, type SpreadsheetSkeleton, type UniverRenderingContext } from "@univerjs/preset-sheets-core";
import type { WorkbookCellImageAsset, WorkbookFloatingShape } from "@quirekit/workbook";
import { createGridImageThumbnails } from "../image/thumbnail";
import { gridPictureTexture, hitGridDrawing, visibleGridDrawingBounds } from "./geometry";
import { paintDrawingSelection, paintGridConnectionSites } from "./handles";
import { createGridDrawingProjection } from "./projection";
import type { GridDrawingPreview } from "./types";
import type { WorkbookGridDrawing, WorkbookGridObject, WorkbookGridOptions } from "../../types";

/** Raster lifetime for one static drawing. */
interface DrawingResource {
  /** File-space position and renderer callback. */
  readonly drawing: WorkbookGridObject;
  /** Lazily decoded image, pending render, or unavailable drawing. */
  image?: HTMLImageElement | "pending" | "unavailable";
}

/** Viewport layer for native workbook drawings. The grid owns clipping and scroll transforms. */
export class WorkbookDrawings extends SheetExtension {
  override uKey = "quirekit-workbook-drawings";
  private readonly lifetime = new AbortController();
  private readonly sheets = new Map<string, DrawingResource[]>();
  private readonly bitmaps = createGridImageThumbnails(0, () => this.parent?.makeDirty(true));
  private pictureAssets = new Set<WorkbookCellImageAsset>();
  private pending = 0;
  private selected: WorkbookGridObject | null = null;
  private gesture: GridDrawingPreview | null = null;
  /** Shared placement for the current revision and the active drag preview. */
  readonly geometry = createGridDrawingProjection(target => this.selected === target && this.gesture?.live ? this.gesture.frame : undefined);
  private outline = "#087F66";

  /** @param options - Grid host and its static drawings. */
  constructor(private readonly options: WorkbookGridOptions) {
    super();
    this.replace(options.drawings ?? []);
  }

  /** @param drawings - New ordered drawings, reusing unaffected resources by identity. */
  replace(drawings: readonly WorkbookGridObject[]): void {
    const previous = new Map([...this.sheets.values()].flatMap(list => list.map(resource => [resource.drawing, resource] as const)));
    this.sheets.clear();
    this.geometry.replace(drawings);
    const assets = new Set<WorkbookCellImageAsset>();
    for (const drawing of drawings) {
      if ("picture" in drawing) assets.add(drawing.picture.asset);
      const sheet = this.sheets.get(drawing.anchor.sheetId) ?? [];
      sheet.push(previous.get(drawing) ?? { drawing });
      this.sheets.set(drawing.anchor.sheetId, sheet);
    }
    for (const asset of this.pictureAssets) if (!assets.has(asset)) this.bitmaps.forget(asset);
    this.pictureAssets = assets;
    this.bitmaps.resize(assets.size);
    this.parent?.makeDirty(true);
  }

  /** @param id - Workbook object identity. @returns Its current drawable projection. */
  drawing(id: string): WorkbookGridObject | undefined {
    for (const sheet of this.sheets.values()) {
      const drawing = sheet.find(({ drawing: { selection } }) => (selection?.chartId ?? selection?.pictureId ?? selection?.shapeId) === id)?.drawing;
      if (drawing) return drawing;
    }
  }

  /** @returns Order above native cells and their contents. */
  override get zIndex(): number { return 100; }

  /** @param skeleton - Active worksheet geometry. @param x - Sheet-space pointer x. @param y - Sheet-space pointer y.
   * @param zoom - Current viewport scale. @returns Topmost visible interactive drawing containing the point. */
  hit(skeleton: SpreadsheetSkeleton, x: number, y: number, zoom: number): WorkbookGridObject | undefined {
    const sheet = this.sheets.get(skeleton.worksheet.getSheetId());
    if (!sheet) return undefined;
    for (let index = sheet.length - 1; index >= 0; index--) {
      const entry = sheet[index]!;
      if (!entry.drawing.selection || "render" in entry.drawing && (!entry.image || typeof entry.image === "string")) continue;
      const { frame, shape } = this.geometry.placement(skeleton, entry.drawing);
      if (hitGridDrawing(entry.drawing, frame, { x, y }, zoom, shape)) return entry.drawing;
    }
    return undefined;
  }

  /** @param drawing - Active object or null when a cell has focus. */
  select(drawing: WorkbookGridObject | null): void {
    if (this.selected === drawing) return;
    this.selected = drawing;
    if (drawing) {
      const { parent } = this.options;
      this.outline = parent.ownerDocument.defaultView?.getComputedStyle(parent).getPropertyValue("--qk-color-border-focus").trim() || "#087F66";
    }
    this.parent?.makeDirty(true);
  }

  /** @param next - Transient object frame, or null when idle. */
  preview(next: GridDrawingPreview | null): void {
    this.gesture = next;
    this.parent?.makeDirty(true);
  }

  /** @param ctx - The clipped worksheet canvas. @param scale - Scale already applied by the grid.
   * @param skeleton - Sheet geometry. @param _diff - Grid damage range. @param info - Active viewport ranges. */
  override draw(ctx: UniverRenderingContext, scale: IScale, skeleton: SpreadsheetSkeleton, _diff?: IRange[], info?: IDrawInfo): void {
    const sheet = this.sheets.get(skeleton.worksheet.getSheetId());
    if (!sheet?.length || !info?.viewRanges.length || this.lifetime.signal.aborted) return;
    const visible = info.viewRanges.map(range => {
      const start = skeleton.getNoMergeCellWithCoordByIndex(range.startRow, range.startColumn, false);
      const end = skeleton.getNoMergeCellWithCoordByIndex(range.endRow, range.endColumn, false);
      return { left: start.startX, top: start.startY, right: end.endX, bottom: end.endY };
    });

    // Cull the painted footprint after rotation in the same sheet coordinates used by the native clip.
    ctx.save();
    for (const resource of sheet) {
      const { drawing } = resource;
      const gesture = this.gesture?.live && drawing === this.selected ? this.gesture : null;
      const { frame, shape } = gesture ?? this.geometry.placement(skeleton, drawing);
      const bounds = visibleGridDrawingBounds(drawing, frame, shape);
      if (!bounds) continue;
      const { x, y, width, height } = bounds;
      if (!visible.some(view => x < view.right && x + width > view.left && y < view.bottom && y + height > view.top)) continue;
      this.paintFrame(ctx, resource, frame, shape);
    }
    if (this.selected && this.selected.anchor.sheetId === skeleton.worksheet.getSheetId()) {
      const { frame, shape } = this.gesture ?? this.geometry.placement(skeleton, this.selected);
      const focus = this.selected.selection;
      const editable = Boolean(focus?.chartId || focus?.pictureId || focus?.shapeId) && this.options.workbook.isEditable();
      const zoom = Math.max(scale.scaleX ?? 1, scale.scaleY ?? 1, 0.1);
      paintDrawingSelection(ctx, this.selected, frame, zoom,
        this.outline, editable, Boolean(this.gesture && !this.gesture.live), shape);
      if (editable && this.gesture?.connectionSites) {
        paintGridConnectionSites(ctx, this.gesture.connectionSites, this.gesture.snappedSite, zoom, this.outline);
      }
    }
    ctx.restore();
  }

  /** @param ctx - Clipped native worksheet canvas. @param resource - Drawing and its cached media.
   * @param frame - Rectangle before rotation, in sheet coordinates. @param preview - Unpublished line direction or guides. */
  private paintFrame(ctx: UniverRenderingContext, resource: DrawingResource, frame: DrawingFrame, preview?: WorkbookFloatingShape): void {
    const { drawing } = resource;
    const { x, y, width, height } = frame.rect;
    if (!("render" in drawing)) {
      ctx.save();
      if (frame.rotation) {
        const { a, b, c, d, e, f } = drawingFrameRotation(frame);
        ctx.transform(a, b, c, d, e, f);
      }
      if ("shape" in drawing) drawing.paint(ctx, x, y, width, height, preview);
      else {
        const decoded = this.bitmaps.get(drawing.picture.asset);
        if (decoded) {
          const { rect, transform } = gridPictureTexture(drawing.picture, x, y, width, height);
          if (transform) ctx.transform(transform.a, transform.b, transform.c, transform.d, transform.e, transform.f);
          ctx.beginPath();
          ctx.rect(x, y, width, height);
          ctx.clip();
          ctx.drawImage(decoded.bitmap, rect.x, rect.y, rect.width, rect.height);
        }
      }
      ctx.restore();
      return;
    }
    if (resource.image === undefined && this.pending < 2) void this.prepare(resource, drawing, width, height);
    if (!resource.image || typeof resource.image === "string") return;
    if (drawing.hasOwnFrame) {
      ctx.drawImage(resource.image, x, y, width, height);
      return;
    }
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(x, y, width, height);
    ctx.drawImage(resource.image, x, y, width, height);
    ctx.strokeStyle = "#D7DCE3";
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, Math.max(0, width - 1), Math.max(0, height - 1));
  }

  /** @param resource - Drawing becoming visible. @param chart - Its rasterizer. @param width - Layout width. @param height - Layout height. */
  private async prepare(resource: DrawingResource, chart: WorkbookGridDrawing, width: number, height: number): Promise<void> {
    const signal = this.lifetime.signal;
    resource.image = "pending";
    this.pending++;
    try {
      const source = await chart.render(width, height, signal);
      if (signal.aborted) return;
      if (!source.startsWith("data:image/png;base64,")) throw new Error("无效的图表预览图像。");
      const image = this.options.parent.ownerDocument.createElement("img");
      image.src = source;
      await image.decode();
      if (!signal.aborted) resource.image = image;
    } catch (error) {
      if (signal.aborted) return;
      resource.image = "unavailable";
      this.options.onError(new Error("有一张原生图表未能显示。", { cause: error }));
    } finally {
      this.pending--;
      if (!signal.aborted) this.parent?.makeDirty(true);
    }
  }

  /** Releases retained images and aborts outstanding rasterization. */
  override dispose(): void {
    this.lifetime.abort();
    this.bitmaps.dispose();
    this.pictureAssets.clear();
    this.sheets.clear();
    this.geometry.replace([]);
    super.dispose();
  }
}
