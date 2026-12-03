import type { WorkbookFloatingShape } from "@quirekit/workbook";
import type { Element } from "@xmldom/xmldom";
import type { XlsxImageAssetReader } from "../image/types";
import { readRelationships, relationshipsPath } from "../opc/relationships";
import { child, children, parsePart, relationshipNs, rootOf } from "../opc/xml";
import type { PackageRelationship } from "../opc/types";
import type { XlsxChart, XlsxFloatingPicture } from "../types";
import { drawingElement, readDrawingAnchor } from "./placement/anchor";
import { readChart } from "./chart";
import { chartNamespace, drawingNamespace } from "./namespaces";
import { readDrawingPicture } from "./picture";
import { readWorksheetShape } from "./shapes/read";
import type { XlsxWorksheetShapeTheme } from "./shapes/types";
import type { XlsxDrawingLayout } from "./placement/types";

/** @param parts - Local OPC archive. @param owner - Part referencing another member. @returns Its relationships by ID. */
export function drawingPartRelationships(parts: Readonly<Record<string, Uint8Array>>, owner: string): ReadonlyMap<string, PackageRelationship> {
  const path = relationshipsPath(owner);
  return parts[path] ? readRelationships(parsePart(parts[path], path), owner) : new Map();
}

/** @param relationships - Already resolved OPC relationships. @param element - Element referencing its ID.
 * @param kind - Last segment of the required relationship type. @returns Valid internal target, if present. */
export function relatedDrawingPath(relationships: ReadonlyMap<string, PackageRelationship>, element: Element, kind: string): string | undefined {
  const id = element.getAttributeNS(relationshipNs, "id");
  const relation = id ? relationships.get(id) : undefined;
  return relation?.type.endsWith("/" + kind) ? relation.path ?? undefined : undefined;
}

/** @param parts - Local OPC archive. @param path - Worksheet part. @param worksheet - Worksheet root.
 * @param sheetId - Workbook-relative sheet identity. @param theme - Workbook theme colors.
 * @param sheets - Workbook sheet IDs by name. @param image - Bounded embedded media resolver.
 * @param shapeTheme - Workbook shape formatting references. @param layout - Native worksheet metrics.
 * @returns Previewable original drawings with their source stacking positions. */
export function readSheetDrawings(parts: Readonly<Record<string, Uint8Array>>, path: string, worksheet: Element,
  sheetId: string, theme: readonly string[], sheets: ReadonlyMap<string, string>, image: XlsxImageAssetReader, shapeTheme: XlsxWorksheetShapeTheme,
  layout: XlsxDrawingLayout) {
  const result = { charts: [] as XlsxChart[], pictures: [] as XlsxFloatingPicture[], shapes: [] as WorkbookFloatingShape[] };
  const drawingRef = child(worksheet, "drawing");
  if (!drawingRef) return result;
  let anchors: Element[];
  let relationships: ReadonlyMap<string, PackageRelationship>;
  try {
    const target = relatedDrawingPath(drawingPartRelationships(parts, path), drawingRef, "drawing");
    if (!target) return result;
    relationships = drawingPartRelationships(parts, target);
    anchors = children(rootOf(parsePart(parts[target], target), drawingNamespace, "wsDr"));
  } catch { return result; }

  const previews = new Map<string, Omit<XlsxChart, "anchor"> | null>();
  for (const [order, node] of anchors.entries()) {
    if (node.namespaceURI !== drawingNamespace) continue;
    const pic = child(node, "pic");
    if (pic) {
      const picture = readDrawingPicture(node, pic, sheetId, order, relationships, image, layout);
      if (picture) result.pictures.push(picture);
      continue;
    }
    const object = drawingElement(node, "sp", drawingNamespace) ?? drawingElement(node, "cxnSp", drawingNamespace);
    if (object) {
      const frame = readWorksheetShape(node, object, sheetId, order, shapeTheme, layout, true);
      if (frame) result.shapes.push(frame.shape);
      continue;
    }
    const frame = drawingElement(node, "graphicFrame", drawingNamespace);
    const graphic = drawingElement(frame, "graphic");
    const reference = drawingElement(drawingElement(graphic, "graphicData"), "chart", chartNamespace);
    if (!reference) continue;
    const anchor = readDrawingAnchor(node, drawingElement(frame, "xfrm", drawingNamespace), sheetId);
    if (!anchor) continue;
    try {
      const target = relatedDrawingPath(relationships, reference, "chart");
      if (!target) continue;
      let chart = previews.get(target);
      if (chart === undefined) {
        // Cache the part once when several native drawing frames reference it.
        previews.set(target, null);
        chart = readChart(rootOf(parsePart(parts[target], target), chartNamespace, "chartSpace"), target, theme, sheetId, sheets);
        previews.set(target, chart);
      }
      if (chart) result.charts.push({ ...chart, anchor, order });
    } catch { /* An unreadable chart remains in the downloaded original package. */ }
  }
  return result;
}
