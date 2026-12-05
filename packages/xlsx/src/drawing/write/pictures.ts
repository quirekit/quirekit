import {
  copyWorkbookFloatingPicture, maximumWorkbookPictures, sameWorkbookFloatingPicture, workbookImagePresentation, workbookPictureDiagramKind,
  type WorkbookFloatingPicture, type WorkbookRasterMimeType, type WorkbookSnapshot
} from "@quirekit/workbook";
import { retainedXlsxRelationshipTargets } from "../../image/relationships";
import type { XlsxPackage } from "../../package/types";

/** @param left - Original checkpoint. @param right - Candidate save. @returns Whether all authored floating pictures are unchanged. */
export function sameXlsxPictures(left: WorkbookSnapshot, right: WorkbookSnapshot): boolean {
  const before = left.pictures ?? [], after = right.pictures ?? [];
  const prior = new Map(before.map(item => [item.id, item]));
  return before.length === after.length && after.every(item => sameWorkbookFloatingPicture(prior.get(item.id) ?? null, item));
}

/**
 * @param source - Original validated drawing owners.
 * @param parts - Package entries being written.
 * @param paths - Final worksheet paths.
 * @param snapshot - Committed drawing and resource definitions.
 * @returns Per-sheet placements plus one reusable native part per raster.
 */
export function planXlsxPictures(source: XlsxPackage, parts: Record<string, Uint8Array>, paths: ReadonlyMap<string, string>,
  snapshot: WorkbookSnapshot) {
  const bySheet = new Map<string, WorkbookFloatingPicture[]>();
  const assets = new Map(snapshot.imageAssets?.map(asset => [asset.id, asset]));
  const initialAssets = new Map(source.baseline?.imageAssets?.map(asset => [asset.id, asset]));
  const ids = new Set(snapshot.charts?.map(chart => chart.id));
  if ((snapshot.pictures?.length ?? 0) > maximumWorkbookPictures) throw new Error("工作簿包含过多浮动图片。");
  for (const input of snapshot.pictures ?? []) {
    const picture = copyWorkbookFloatingPicture(input);
    const { id, assetId, anchor: { sheetId } } = picture;
    if (ids.has(id) || !paths.has(sheetId) || !assets.has(assetId)) {
      throw new Error("浮动图片标识重复，或对应的工作表或媒体不存在。");
    }
    if (workbookPictureDiagramKind(picture) && assets.get(assetId)!.mimeType !== "image/png") {
      throw new Error("可编辑绘图必须包含原生 PNG 预览。");
    }
    const list = bySheet.get(sheetId) ?? [];
    list.push(picture);
    bySheet.set(sheetId, list);
    ids.add(id);
  }
  const media = new Map<string, string>();
  const originalMedia = new Set<string>();
  for (const graph of source.drawingGraphs?.values() ?? []) {
    for (const { picture: { assetId }, path } of graph.pictures) {
      originalMedia.add(path);
      const original = initialAssets.get(assetId), next = assets.get(assetId);
      if (parts[path] && original && next?.mimeType === original.mimeType && next.data === original.data) media.set(assetId, path);
    }
  }
  return {
    bySheet,
    /** @param assetId - Resource from a validated picture. @param allocate - Reserves a MIME-declared media part. @returns Its package path. */
    path(assetId: string, allocate: (mime: WorkbookRasterMimeType) => string): string {
      const cached = media.get(assetId);
      if (cached) return cached;
      const asset = assets.get(assetId)!;
      const path = allocate(asset.mimeType);
      parts[path] = workbookImagePresentation(asset).bytes();
      media.set(assetId, path);
      return path;
    },
    /** @param remove - Removes a part and its explicit content-type override. */
    collectUnused(remove: (path: string) => void): void {
      if (!originalMedia.size) return;
      const targets = retainedXlsxRelationshipTargets(parts);
      if (targets) for (const path of originalMedia) if (!targets.has(path)) remove(path);
    }
  };
}
