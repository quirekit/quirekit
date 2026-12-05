import { assertWorkbookDrawingGroups, workbookLiteralResult,
  copyWorkbookChart, maximumWorkbookCharts, readWorkbookChartData, sameWorkbookChart, sameWorkbookChartContent, sameWorkbookFloatingPicture, workbookChartDataRanges, workbookColumns,
  type WorkbookAddress, type WorkbookCell, type WorkbookChart, type WorkbookRasterMimeType, type WorkbookSnapshot
} from "@quirekit/workbook";
import { editPartRelationships, hyperlinkRelationship, relationshipsPath } from "../../opc/relationships";
import { children, contentTypeNs, parsePart, relationshipNs, rootOf, spreadNs, writePart } from "../../opc/xml";
import type { XlsxPackage } from "../../package/types";
import type { XlsxWriteOptions } from "../../types";
import { drawingContentTypes } from "../namespaces";
import { readXlsxDrawingLayout } from "../placement/axes";
import type { XlsxChartPart, XlsxDrawingFrame } from "../types";
import { writeChartSpace } from "./chart";
import { writeXlsxDrawing, writeXlsxDrawingRelationships, writeWorksheetDrawing } from "./drawing";
import { reorderXlsxDrawingAnchors } from "./order";
import { planXlsxPictures } from "./pictures";
import { planXlsxShapes, sameXlsxShape } from "./shapes";
import { planXlsxSlicerDrawings, planXlsxSlicerFrames } from "../slicer/plan";

/** @param snapshot - Saved data. @param options - Cache access for the same revision.
 * @returns Sparse lookup scoped to the sheets referenced by charts. */
function snapshotPointReader(snapshot: WorkbookSnapshot, options: XlsxWriteOptions) {
  const sheets = new Map(snapshot.sheets.map(sheet => [sheet.id, sheet.cells]));
  const rows = new Map<string, Map<number, WorkbookCell>>();
  return {
    /** @param address - Source cell. @returns Stored input or formula value. */
    read(address: WorkbookAddress) {
      const { sheetId, row, column } = address;
      let inputs = rows.get(sheetId);
      if (!inputs) {
        inputs = new Map(sheets.get(sheetId)?.map(({ row, column, input }) => [row * workbookColumns + column, input]));
        rows.set(sheetId, inputs);
      }
      const input = inputs.get(row * workbookColumns + column);
      return { result: input?.kind === "formula" ? options.result?.(address) ?? { status: "unavailable" as const }
        : workbookLiteralResult(input ?? null), formula: input?.kind === "formula" };
    }
  };
}

/** @param left - Earlier checkpoint. @param right - New checkpoint. @returns Whether ordered chart definitions are equal. */
export function sameXlsxCharts(left: WorkbookSnapshot, right: WorkbookSnapshot): boolean {
  const before = left.charts ?? [], after = right.charts ?? [];
  return before.length === after.length && before.every((chart, index) => sameWorkbookChart(chart, after[index]!));
}

/**
 * Writes exclusively owned drawings. Existing identities survive source edits
 * and new parts reserve paths against every original member before allocation.
 * @param source - Package and validated original drawing graphs.
 * @param parts - Staged archive entries.
 * @param paths - Final worksheet part paths by ID.
 * @param snapshot - Committed chart definitions and their data.
 * @param options - Calculated values for the saved revision.
 * @param refreshData - Inputs or workbook references may have changed.
 * @param revisedLayout - Worksheets whose saved row or column geometry changed.
 */
export function writeWorkbookDrawings(source: XlsxPackage, parts: Record<string, Uint8Array>, paths: ReadonlyMap<string, string>,
  snapshot: WorkbookSnapshot, options: XlsxWriteOptions, refreshData: boolean, revisedLayout: ReadonlySet<string>): void {
  const slicers = planXlsxSlicerDrawings(snapshot);
  if (!snapshot.charts?.length && !snapshot.pictures?.length && !snapshot.shapes?.length && !slicers.size && !source.drawingGraphs?.size) return;
  const images = planXlsxPictures(source, parts, paths, snapshot);
  const shapes = planXlsxShapes(snapshot, paths);
  assertWorkbookDrawingGroups(snapshot.charts ?? [], [...images.bySheet.values()].flat(), [...shapes.values()].flat());
  const names = new Map(snapshot.sheets.map(sheet => [sheet.id, sheet.name]));
  const bySheet = new Map<string, WorkbookChart[]>();
  const chartIds = new Set<string>();
  if ((snapshot.charts?.length ?? 0) > maximumWorkbookCharts) throw new Error("工作簿的可编辑图表数量过多。");
  for (const item of snapshot.charts ?? []) {
    const chart = copyWorkbookChart(item);
    const id = chart.anchor.sheetId;
    if (chartIds.has(chart.id) || !paths.has(id) || workbookChartDataRanges(chart).some(range => !names.has(range.sheetId))) {
      throw new Error("图表标识重复或引用了不存在的工作表。");
    }
    const owned = bySheet.get(id) ?? [];
    owned.push(chart);
    bySheet.set(id, owned);
    chartIds.add(chart.id);
  }

  const manifestPath = "[Content_Types].xml";
  const manifest = parsePart(parts[manifestPath], manifestPath), root = rootOf(manifest, contentTypeNs, "Types");
  const overrides = new Map(children(root, "Override").map(item => [item.getAttribute("PartName"), item]));
  const reserved = new Set(Object.keys(parts).map(path => path.toLowerCase()));
  const base = source.workbookPath.slice(0, source.workbookPath.lastIndexOf("/") + 1);
  const serial = { chart: 1, drawing: 1, picture: 1 };
  let manifestChanged = false;
  const reader = snapshotPointReader(snapshot, options);

  /** @param kind - Content type of a new owned part. @returns Unused part URI from the workbook's directory. */
  function allocate(kind: "chart" | "drawing"): string {
    let path: string;
    do { path = `${base}${kind}s/${kind}${serial[kind]++}.xml`; }
    while (reserved.has(path.toLowerCase()) || reserved.has(relationshipsPath(path).toLowerCase()));
    return declare(path, drawingContentTypes[kind]);
  }

  /** @param mime - Referenced raster format. @returns New media path protected from collisions. */
  function allocateMedia(mime: WorkbookRasterMimeType): string {
    const extension = mime === "image/png" ? "png" : "jpeg";
    let path: string;
    do { path = `${base}media/picture${serial.picture++}.${extension}`; }
    while (reserved.has(path.toLowerCase()) || reserved.has(relationshipsPath(path).toLowerCase()));
    return declare(path, mime);
  }

  /** @param path - New package path. @param type - Its OPC content type. @returns The reserved path. */
  function declare(path: string, type: string): string {
    reserved.add(path.toLowerCase());
    const override = manifest.createElementNS(contentTypeNs, "Override");
    override.setAttribute("PartName", "/" + path);
    override.setAttribute("ContentType", type);
    root.appendChild(override);
    manifestChanged = true;
    return path;
  }

  /** @param path - Exclusively owned native part that no longer has a reference. */
  function remove(path: string): void {
    delete parts[path];
    delete parts[relationshipsPath(path)];
    const override = overrides.get("/" + path);
    if (override) { root.removeChild(override); manifestChanged = true; }
  }

  for (const sheetId of new Set([...(source.drawingGraphs?.keys() ?? []), ...bySheet.keys(), ...images.bySheet.keys(), ...shapes.keys(), ...slicers.keys()])) {
    const native = source.drawingGraphs?.get(sheetId);
    const path = paths.get(sheetId);
    const charts = bySheet.get(sheetId) ?? [];
    const pictures = images.bySheet.get(sheetId) ?? [];
    const worksheetShapes = shapes.get(sheetId) ?? [];
    const views = slicers.get(sheetId) ?? [];
    if (views.length && !path) throw new Error("切片器位置指向不存在的工作表。");
    const before = new Map(native?.parts.map(part => [part.chart.id, part]));
    if (!path || !charts.length && !pictures.length && !worksheetShapes.length && !views.length) {
      if (native) {
        for (const { path } of native.parts) remove(path);
        remove(native.drawingPath);
        if (path) {
          const relationships = editPartRelationships(parts, path);
          relationships.remove(native.relationshipId);
          relationships.write();
          writeWorksheetDrawing(parts, path, undefined);
        }
      }
      continue;
    }
    const after: XlsxChartPart[] = [];
    const frames = [...(native?.parts ?? []), ...(native?.pictures ?? [])];
    const originalShapes = native?.shapes ?? [];
    const originalSlicers = native?.slicers ?? [];
    const occupied = new Set([...frames, ...originalShapes, ...originalSlicers].map(part => part.frameId));
    for (const id of native?.groupFrames?.values() ?? []) occupied.add(id);
    const linked = new Set(frames.map(part => part.relationshipId));
    let nextFrame = 1, nextRelationship = 1;
    /** @returns The next unused object ID in this drawing. */
    function frameId(): number {
      while (occupied.has(nextFrame)) nextFrame++;
      return nextFrame++;
    }
    /** @returns A new drawing-local OPC relationship ID. */
    function relationshipId(): string {
      while (linked.has(`rId${nextRelationship}`)) nextRelationship++;
      return `rId${nextRelationship++}`;
    }
    for (const chart of charts) {
      const prior = before.get(chart.id);
      if (prior) {
        after.push({ ...prior, chart });
        before.delete(chart.id);
        if (refreshData || !sameWorkbookChartContent(prior.chart, chart)) {
          parts[prior.path] = writeChartSpace(chart, readWorkbookChartData(chart, reader), names);
        }
      } else {
        const objectId = frameId();
        const part = { chart, path: allocate("chart"), frameId: objectId, frameName: `Chart ${objectId}`, relationshipId: relationshipId() };
        after.push(part);
        parts[part.path] = writeChartSpace(chart, readWorkbookChartData(chart, reader), names);
      }
    }
    for (const { path } of before.values()) remove(path);
    const drawingPath = native?.drawingPath ?? allocate("drawing");
    const originalParts = native?.parts ?? [];
    const originalPictures = native?.pictures ?? [];
    const priorPictures = new Map(originalPictures.map(part => [part.picture.id, part]));
    const nextPictures = pictures.map(picture => {
      const prior = priorPictures.get(picture.id);
      const media = images.path(picture.assetId, allocateMedia);
      return { picture, path: media, frameId: prior?.frameId ?? frameId(),
        relationshipId: prior?.path === media ? prior.relationshipId : relationshipId() };
    });
    const priorShapes = new Map(originalShapes.map(part => [part.shape.id, part]));
    const nextShapes = worksheetShapes.map(shape => ({ shape, frameId: priorShapes.get(shape.id)?.frameId ?? frameId() }));
    const nextSlicers = planXlsxSlicerFrames(views, originalSlicers, frameId);
    const needsDrawingLayout = pictures.some(picture => picture.rotation || picture.groupPath || picture.resizeWithCells === false)
      || worksheetShapes.some(shape => shape.rotation || shape.connector || shape.groupPath);
    const changed = nextSlicers.changed || needsDrawingLayout && revisedLayout.has(sheetId) || after.length !== originalParts.length || after.some(({ chart }, index) => {
      const original = originalParts[index]?.chart;
      return original?.id !== chart.id || original.order !== chart.order || JSON.stringify(original.anchor) !== JSON.stringify(chart.anchor);
    }) || nextPictures.length !== originalPictures.length || nextPictures.some(({ picture, path }) => {
      const prior = priorPictures.get(picture.id);
      return path !== prior?.path || !sameWorkbookFloatingPicture(prior.picture, picture);
    }) || nextShapes.length !== originalShapes.length || nextShapes.some(({ shape }) => !sameXlsxShape(priorShapes.get(shape.id)?.shape, shape));
    if (changed) {
      const ordered: { readonly part: XlsxDrawingFrame; readonly order: number }[] = after.map((part, index) => ({ part, order: part.chart.order ?? index }));
      for (const part of nextPictures) ordered.push({ part, order: part.picture.order });
      for (const part of nextShapes) ordered.push({ part, order: part.shape.order });
      for (const part of nextSlicers.parts) ordered.push({ part, order: part.slicer.order });
      const frames = ordered.sort((left, right) => left.order - right.order).map(({ part }) => part);
      const reordered = native && !revisedLayout.has(sheetId) && !nextSlicers.changed
        ? reorderXlsxDrawingAnchors(native, parts[drawingPath]!, frames) : undefined;
      if (reordered) parts[drawingPath] = reordered;
      else {
        const dimensions = needsDrawingLayout ? readXlsxDrawingLayout(rootOf(parsePart(parts[path], path), spreadNs, "worksheet"), sheetId)(options.drawingDigitWidth) : undefined;
        parts[drawingPath] = writeXlsxDrawing(frames, parts, dimensions, group => native?.groupFrames?.get(group.id) ?? frameId());
        const entry = relationshipsPath(drawingPath);
        if (after.length || nextPictures.length) parts[entry] = writeXlsxDrawingRelationships([...after, ...nextPictures]);
        else delete parts[entry];
      }
    }
    if (!native) {
      const relationships = editPartRelationships(parts, path);
      const managed = source.pivotGraph?.worksheetRelations.get(path);
      if ([...relationships.entries.values()].some(relation =>
        !managed?.has(relation.id) && (relation.type !== hyperlinkRelationship || relation.path !== null))) {
        throw new Error("工作表的绘图关系无法安全替换。");
      }
      const relationshipId = relationships.add(relationshipNs + "/drawing", "/" + drawingPath.split("/").map(encodeURIComponent).join("/"));
      relationships.write();
      writeWorksheetDrawing(parts, path, relationshipId);
    }
  }
  images.collectUnused(remove);
  if (manifestChanged) parts[manifestPath] = writePart(manifest);
}
