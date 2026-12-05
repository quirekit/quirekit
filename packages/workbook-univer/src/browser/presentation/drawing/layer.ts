import type { DrawingFrame, DrawingFrameRect } from "@quirekit/drawing-geometry";
import type { IRange, IScale } from "@univerjs/core";
import { SheetExtension, type IDrawInfo, type SpreadsheetSkeleton, type UniverRenderingContext } from "@univerjs/preset-sheets-core";
import type { WorkbookCellImageAsset, WorkbookFloatingShape } from "@quirekit/workbook";
import { createGridImageThumbnails } from "../image/thumbnail";
import { hitGridDrawing, visibleGridDrawingBounds } from "./geometry";
import { canTransformGridDrawingGroup, gridDrawingGroupFrame, selectedGridDrawingGroup } from "./group";
import { paintDrawingGroupSelection, paintDrawingSelection, paintGridConnectionSites } from "./handles";
import { translatedGridDrawingRect } from "./motion";
import { paintGridDrawingCut, paintGridDrawingFrame, paintGridDrawingGroupFocus } from "./paint";
import { createGridDrawingProjection } from "./projection";
import { gridDrawingId } from "./selection/identity";
import type { GridDrawingPlacement, GridDrawingPreview } from "./types";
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
  private readonly ids = new Map<string, WorkbookGridObject>();
  private readonly groups = new Map<string, WorkbookGridObject[]>();
  private readonly bitmaps = createGridImageThumbnails(0, () => this.parent?.makeDirty(true));
  private pictureAssets = new Set<WorkbookCellImageAsset>();
  private pending = 0;
  private selected = new Set<WorkbookGridObject>();
  private groupFocus?: { readonly id: string; readonly transformable: boolean } | undefined;
  private cut = new Set<string>();
  private gesture: GridDrawingPreview | null = null;
  /** Shared placement for the current revision and the active drag preview. */
  readonly geometry = createGridDrawingProjection((target, frame) => {
    if (!this.selected.has(target) || !this.gesture?.live) return;
    const { translation, members } = this.gesture;
    if (members) return members.get(target);
    return translation ? { frame: { ...frame, rect: translatedGridDrawingRect(frame.rect, translation) } } : this.gesture;
  });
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
    this.ids.clear();
    this.groups.clear();
    this.geometry.replace(drawings);
    const assets = new Set<WorkbookCellImageAsset>();
    for (const drawing of drawings) {
      const id = gridDrawingId(drawing);
      if (id) this.ids.set(id, drawing);
      const group = drawing.selection?.group?.id;
      if (group) {
        const members = this.groups.get(group);
        if (members) members.push(drawing);
        else this.groups.set(group, [drawing]);
      }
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
  drawing(id: string): WorkbookGridObject | undefined { return this.ids.get(id); }

  /** @param drawing - An interactive object. @returns All members selected together with it. */
  selectionUnit(drawing: WorkbookGridObject): readonly WorkbookGridObject[] {
    const id = drawing.selection?.group?.id;
    return id ? this.groups.get(id) ?? [drawing] : [drawing];
  }

  /** @param sheetId - Active worksheet. @returns Its focusable objects in sheet paint order. */
  selectable(sheetId: string): WorkbookGridObject[] {
    return this.sheets.get(sheetId)?.flatMap(({ drawing }) => drawing.selection ? [drawing] : []) ?? [];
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

  /** @param drawings - Active objects, or an empty list when a cell has focus. */
  select(drawings: readonly WorkbookGridObject[]): void {
    this.selected = new Set(drawings);
    const group = selectedGridDrawingGroup(drawings);
    this.groupFocus = group && { id: group.id, transformable: canTransformGridDrawingGroup(drawings) };
    if (drawings.length) {
      const { parent } = this.options;
      this.outline = parent.ownerDocument.defaultView?.getComputedStyle(parent).getPropertyValue("--qk-color-border-focus").trim() || "#087F66";
    }
    this.parent?.makeDirty(true);
  }

  /** @param skeleton - Active worksheet layout. @returns The group's current oriented bounds and available controls. */
  selectedGroup(skeleton: SpreadsheetSkeleton) {
    const focus = this.groupFocus, members = focus && this.groups.get(focus.id), first = members?.[0];
    if (!focus || !members || !first || first.anchor.sheetId !== skeleton.worksheet.getSheetId()) return;
    const frame = this.gesture?.members ? this.gesture.frame : gridDrawingGroupFrame(members, drawing => this.geometry.placement(skeleton, drawing));
    const cut = members.some(member => this.cut.has(gridDrawingId(member) ?? ""));
    return { groupId: focus.id, frame, first, cut, editable: !cut && focus.transformable && this.options.workbook.isEditable() };
  }

  /** @param next - Transient object frame, or null when idle. */
  preview(next: GridDrawingPreview | null): void {
    this.gesture = next;
    this.parent?.makeDirty(true);
  }

  /** @param ids - Objects whose frames indicate a local pending move. */
  markCut(ids: readonly string[]): void {
    this.cut = new Set(ids);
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
    const selected: { drawing: WorkbookGridObject; placement: GridDrawingPlacement; cut?: boolean }[] = [];
    const groups = new Map<string, { bounds: DrawingFrameRect; cut: boolean }>();
    const groupFrame = this.selectedGroup(skeleton);
    for (const resource of sheet) {
      const { drawing } = resource;
      const focused = this.selected.has(drawing);
      const gesture = focused && this.gesture?.live && !this.gesture.translation && !this.gesture.members ? this.gesture : null;
      const ghost = focused && this.gesture && !this.gesture.live ? this.gesture : null;
      if (ghost) selected.push({ drawing, placement: ghost });
      const placement = gesture ?? this.geometry.placement(skeleton, drawing);
      const { frame, shape } = placement;
      const bounds = visibleGridDrawingBounds(drawing, frame, shape);
      if (!bounds) continue;
      const cut = this.cut.size > 0 && this.cut.has(gridDrawingId(drawing) ?? "");
      const group = drawing.selection?.group?.id;
      if (group && group !== groupFrame?.groupId && (focused || cut)) {
        const previous = groups.get(group);
        const first = previous?.bounds;
        if (!first) groups.set(group, { bounds, cut });
        else {
          const x = Math.min(first.x, bounds.x), y = Math.min(first.y, bounds.y);
          groups.set(group, { cut: cut || previous?.cut === true,
            bounds: { x, y, width: Math.max(first.x + first.width, bounds.x + bounds.width) - x,
              height: Math.max(first.y + first.height, bounds.y + bounds.height) - y } });
        }
      }
      const { x, y, width, height } = bounds;
      if (!visible.some(view => x < view.right && x + width > view.left && y < view.bottom && y + height > view.top)) continue;
      this.paintFrame(ctx, resource, frame, shape);
      if (!group && (focused || cut) && !ghost) selected.push({ drawing, placement, cut });
    }
    const zoom = Math.max(scale.scaleX ?? 1, scale.scaleY ?? 1, 0.1);
    for (const { bounds, cut } of groups.values()) {
      if (cut) paintGridDrawingCut(ctx, { rect: bounds, rotation: 0 }, zoom, this.outline);
      else paintGridDrawingGroupFocus(ctx, bounds, zoom, this.outline);
    }
    if (groupFrame) {
      if (groupFrame.cut) paintGridDrawingCut(ctx, groupFrame.frame, zoom, this.outline);
      else paintDrawingGroupSelection(ctx, groupFrame.frame, zoom, this.outline, groupFrame.editable);
    }
    for (const { drawing, placement, cut } of selected) {
      const { frame, shape } = placement;
      if (cut) { paintGridDrawingCut(ctx, frame, zoom, this.outline); continue; }
      const editable = this.selected.size === 1 && Boolean(gridDrawingId(drawing)) && this.options.workbook.isEditable();
      paintDrawingSelection(ctx, drawing, frame, zoom, this.outline, editable, Boolean(this.gesture && !this.gesture.live), shape);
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
    if ("render" in drawing) {
      if (resource.image === undefined && this.pending < 2) void this.prepare(resource, drawing, frame.rect.width, frame.rect.height);
      paintGridDrawingFrame(ctx, drawing, frame, typeof resource.image === "string" ? undefined : resource.image);
      return;
    }
    const bitmap = "picture" in drawing ? this.bitmaps.get(drawing.picture.asset)?.bitmap : undefined;
    paintGridDrawingFrame(ctx, drawing, frame, bitmap, preview);
  }

  /** @param resource - Drawing becoming visible. @param drawing - Its rasterizer. @param width - Layout width. @param height - Layout height. */
  private async prepare(resource: DrawingResource, drawing: WorkbookGridDrawing, width: number, height: number): Promise<void> {
    const signal = this.lifetime.signal;
    resource.image = "pending";
    this.pending++;
    try {
      const source = await drawing.render(width, height, signal);
      if (signal.aborted) return;
      if (!source.startsWith("data:image/png;base64,")) throw new Error("无效的绘图预览图像。");
      const image = this.options.parent.ownerDocument.createElement("img");
      image.src = source;
      await image.decode();
      if (!signal.aborted) resource.image = image;
    } catch (error) {
      if (signal.aborted) return;
      resource.image = "unavailable";
      this.options.onError(new Error("有一个原生绘图对象未能显示。", { cause: error }));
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
    this.ids.clear();
    this.groups.clear();
    this.selected.clear();
    this.cut.clear();
    this.geometry.replace([]);
    super.dispose();
  }
}
