import type { WorkbookRasterAsset } from "@quirekit/workbook";
import type { GridDrawingClipboardSelection } from "../../clipboard/types";
import type { UniverGridWorkbook, WorkbookGridObject, WorkbookGridOptions } from "../../types";
import { gridDrawingBatchRestriction } from "./group";
import type { WorkbookDrawings } from "./layer";
import { gridDrawingId } from "./selection/identity";

/** @param selected - Current selected objects. @param grid - Native worksheet geometry.
 * @param layer - Current drawing projection. @param workbook - Canonical drawing content.
 * @returns Clipboard snapshot matching the displayed frames and immutable drawing data. */
export function captureGridDrawingClipboard(selected: readonly WorkbookGridObject[], grid: UniverGridWorkbook, layer: WorkbookDrawings,
  workbook: WorkbookGridOptions["workbook"]): GridDrawingClipboardSelection | undefined {
  if (!selected.length) return;
  const blocked = gridDrawingBatchRestriction(selected);
  if (blocked) throw new Error(blocked);
  const skeleton = grid.getActiveSheet().getSkeleton();
  if (!skeleton) return;
  const charts = new Map(workbook.charts().map(chart => [chart.id, chart]));
  const pictures = new Map(workbook.pictures().map(picture => [picture.id, picture]));
  const assets = new Map<string, WorkbookRasterAsset>();
  const membership = new Set(selected.map(gridDrawingId));
  const ordered = layer.selectable(skeleton.worksheet.getSheetId()).filter(drawing => membership.has(gridDrawingId(drawing)));
  if (ordered.length !== selected.length) throw new Error("找不到要移动或复制的绘图对象。");
  const items = ordered.map(drawing => {
    const { frame: { rect: frame }, shape } = layer.geometry.placement(skeleton, drawing);
    const id = gridDrawingId(drawing)!;
    if ("shape" in drawing) return { kind: "shape" as const, value: shape ?? drawing.shape, frame };
    const picture = pictures.get(id);
    if (picture) {
      const asset = workbook.imageAsset(picture.assetId);
      if (!asset) throw new Error("浮动图片缺少原始资源。");
      assets.set(asset.id, asset);
      return { kind: "picture" as const, value: picture, frame };
    }
    const chart = charts.get(id);
    if (chart) return { kind: "chart" as const, value: chart, frame };
    throw new Error("找不到要移动或复制的绘图对象。");
  });
  return { text: ordered.map(drawing => drawing.selection!.label).join("\n"), items, imageAssets: [...assets.values()] };
}
