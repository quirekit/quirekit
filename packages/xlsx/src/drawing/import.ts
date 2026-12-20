import type { Element } from "@xmldom/xmldom";
import { createWorkbookImageAsset, maximumWorkbookCharts, maximumWorkbookPictures, maximumWorkbookShapes, type WorkbookFloatingShape, type WorkbookCellImageAsset, type WorkbookRasterAsset, type WorkbookStoredCell, type WorkbookSheetAppearance } from "@quirekit/workbook";
import { createXlsxImageAssetReader } from "../image/raster";
import { readRelationships } from "../opc/relationships";
import { child, children, contentTypeNs, parsePart, parseWorksheetPart, rootOf } from "../opc/xml";
import type { XlsxChart, XlsxFloatingPicture } from "../types";
import { createProtectedChartReader } from "./retained/read";
import { readXlsxDrawingGraph } from "./graph";
import type { XlsxDrawingGroup } from "./group/types";
import { drawingContentTypes } from "./namespaces";
import { createXlsxDrawingLayout } from "./placement/axes";
import { readSheetDrawings } from "./read";
import type { XlsxWorksheetShapeTheme } from "./shapes/types";
import type { XlsxDrawingLayout } from "./placement/types";
import type { XlsxDrawingGraph } from "./types";

/** @param archive - Original package. @param graphs - Potentially writable graphs. @returns Whether every part has one owner. */
function exclusivelyOwned(archive: Readonly<Record<string, Uint8Array>>, graphs: ReadonlyMap<string, XlsxDrawingGraph>): boolean {
  const owners = new Map<string, string>();
  const chartIds = new Set<string>();
  const pictureIds = new Set<string>();
  const shapeIds = new Set<string>();
  const drawingIds = new Set<string>();
  const paths = new Set<string>();
  try {
    for (const graph of graphs.values()) {
      if (owners.has(graph.drawingPath)) return false;
      owners.set(graph.drawingPath, graph.worksheetPath);
      for (const id of graph.groupFrames?.keys() ?? []) {
        if (drawingIds.has(id)) return false;
        drawingIds.add(id);
      }
      for (const { picture } of graph.pictures) {
        if (drawingIds.has(picture.id)) return false;
        pictureIds.add(picture.id);
        drawingIds.add(picture.id);
      }
      for (const { shape } of graph.shapes) {
        if (drawingIds.has(shape.id)) return false;
        drawingIds.add(shape.id);
        shapeIds.add(shape.id);
      }
      for (const { chart, path } of graph.parts) {
        if (owners.has(path) || drawingIds.has(chart.id)) return false;
        drawingIds.add(chart.id);
        owners.set(path, graph.drawingPath);
        chartIds.add(chart.id);
      }
    }
    if (!owners.size) return true;
    if (chartIds.size > maximumWorkbookCharts || pictureIds.size > maximumWorkbookPictures || shapeIds.size > maximumWorkbookShapes) return false;
    const manifest = rootOf(parsePart(archive["[Content_Types].xml"], "[Content_Types].xml"), contentTypeNs, "Types");
    const types = new Map(children(manifest, "Override").map(node => [node.getAttribute("PartName"), node.getAttribute("ContentType")]));
    for (const graph of graphs.values()) {
      if (types.get("/" + graph.drawingPath) !== drawingContentTypes.drawing
        || graph.parts.some(part => types.get("/" + part.path) !== drawingContentTypes.chart)) return false;
    }
    for (const [part, bytes] of Object.entries(archive)) {
      const link = /^(.*)_rels\/([^/]*)\.rels$/u.exec(part);
      if (!link) continue;
      const owner = link[1]! + link[2]!;
      for (const relationship of readRelationships(parsePart(bytes, part), owner).values()) {
        if (!relationship.path || !owners.has(relationship.path)) continue;
        if (owners.get(relationship.path) !== owner || paths.has(relationship.path)) return false;
        paths.add(relationship.path);
      }
    }
    return paths.size === owners.size;
  } catch {
    return false;
  }
}

/** @param archive - Retained XLSX members. @param theme - Workbook palette. @param sheets - IDs by lowercased native name.
 * @param shapeTheme - The original drawing format scheme.
 * @returns Separation between editable graphs and cached drawings kept in the original. */
export function createXlsxDrawingImport(
  archive: Readonly<Record<string, Uint8Array>>, theme: readonly string[], sheets: ReadonlyMap<string, string>, shapeTheme: XlsxWorksheetShapeTheme
) {
  const protectedCharts = createProtectedChartReader(archive, theme, sheets);
  const drawingGraphs = new Map<string, XlsxDrawingGraph>();
  const layouts = new Map<string, XlsxDrawingLayout>();
  const previews: XlsxChart[] = [];
  const pictures: XlsxFloatingPicture[] = [];
  const shapes: WorkbookFloatingShape[] = [];
  const groups: XlsxDrawingGroup[] = [];
  const image = createXlsxImageAssetReader(archive);
  const assets = new Map<string, WorkbookRasterAsset>();

  /** @param path - Internal media part. @param raster - Validated raster. @returns Resource ID for all matching objects. */
  function register(path: string, raster: WorkbookCellImageAsset): string {
    let asset = assets.get(path);
    if (!asset) {
      // Each room participant reads the same document in worksheet order before applying shared edits.
      asset = createWorkbookImageAsset("xlsx-drawing-image-" + (assets.size + 1), raster.bytes());
      assets.set(path, asset);
    }
    return asset.id;
  }

  /** @param path - Worksheet part. @param worksheet - Sheet XML. @param sheetId - Workbook sheet identity. */
  function addPreviews(path: string, worksheet: Element, sheetId: string): void {
    const source = readSheetDrawings(archive, path, worksheet, sheetId, theme, sheets, image, shapeTheme, layouts.get(sheetId)!);
    for (const chart of source.charts) previews.push(chart);
    for (const picture of source.pictures) pictures.push(picture);
    for (const shape of source.shapes) shapes.push(shape);
    for (const group of source.groups) groups.push(group);
  }

  return {
    /** @param path - Native sheet part. @param worksheet - Parsed worksheet. @param sheetId - Stable session ID.
     * @param appearance - Native row and column layout. @param hyperlinkRelations - Native text links managed by the worksheet codec.
     * @param literals - Inputs only when the caller can lock the worksheet and preserve its parts.
     * @returns Whether the drawing is managed by the editable graph or protected as a whole. */
    add(path: string, worksheet: Element, sheetId: string, appearance: WorkbookSheetAppearance, hyperlinkRelations?: ReadonlySet<string>,
      literals?: readonly WorkbookStoredCell[]): boolean {
      if (!child(worksheet, "drawing")) return false;
      const layout = createXlsxDrawingLayout(appearance);
      layouts.set(sheetId, layout);
      const graph = readXlsxDrawingGraph(archive, path, worksheet, sheetId, sheets, hyperlinkRelations, image, shapeTheme, register, layout);
      if (graph) drawingGraphs.set(sheetId, graph);
      else {
        const retained = literals && protectedCharts.read(path, worksheet, sheetId, literals);
        if (retained) { previews.push(retained); return true; }
        addPreviews(path, worksheet, sheetId);
      }
      return Boolean(graph);
    },
    /** @param restrictions - Reasons the workbook must keep its original parts. @param workbookPath - Directory owner.
     * @returns Final drawing import state. */
    finish(restrictions: Set<string>, workbookPath: string) {
      const protectedGraph = protectedCharts.finish(restrictions, workbookPath);
      if (!exclusivelyOwned(archive, drawingGraphs)) {
        restrictions.add("绘图关系共用部件或对象数量超限");
        for (const [sheetId, graph] of drawingGraphs) {
          const path = graph.worksheetPath;
          const worksheet = parseWorksheetPart(archive[path], path);
          addPreviews(path, worksheet, sheetId);
        }
        drawingGraphs.clear();
      }
      const mapped = [...drawingGraphs.values()];
      const editable = mapped.flatMap(graph => graph.pictures);
      return { protectedGraph, charts: mapped.flatMap(graph => graph.parts.map(part => part.chart)), drawingGraphs, previews, pictures, shapes, groups,
        editableShapes: mapped.flatMap(graph => graph.shapes.map(part => part.shape)),
        editablePictures: editable.map(part => part.picture),
        pictureAssets: [...new Set(editable.map(part => part.path))].map(path => assets.get(path)!) };
    }
  };
}
