import type { Element } from "@xmldom/xmldom";
import { assertWorkbookShapeConnectionGraph, type WorkbookDrawingPoint } from "@quirekit/workbook";
import { v4 as uuidv4 } from "uuid";
import type { XlsxImageAssetReader } from "../image/types";
import type { PackageRelationship } from "../opc/types";
import { child, children, parsePart, readIndex, relationshipNs, rootOf } from "../opc/xml";
import { readXlsxChartDefinition } from "./definition/read";
import { chartNamespace, drawingMainNamespace, drawingNamespace } from "./namespaces";
import { readDrawingMarker } from "./placement/marker";
import { drawingPartRelationships } from "./read";
import { hasKnownAttributes, hasKnownChildren } from "../opc/shape";
import { readEditableXlsxPicture } from "./editable-picture";
import { readWorksheetShape } from "./shapes/read";
import type { XlsxWorksheetShapeTheme } from "./shapes/types";
import { drawingCreationId } from "./identity";
import type { XlsxDrawingLayout } from "./placement/types";
import type { XlsxDrawingGraph, XlsxChartPart, XlsxPicturePart, XlsxShapePart } from "./types";

/** @param node - Native cell corner. @returns Coordinates if all marker data can be preserved. */
function chartMarker(node: Element | undefined): WorkbookDrawingPoint | null {
  if (!node || !hasKnownAttributes(node, []) || !hasKnownChildren(node, ["col", "colOff", "row", "rowOff"])
    || children(node).some(part => !hasKnownAttributes(part, []) || !hasKnownChildren(part, []))) return null;
  return readDrawingMarker(node);
}

/** @param node - Drawing or chart reference. @param links - Its OPC relationships. @param kind - Native relationship type.
 * @returns Identity and path of a known internal target. */
function chartLink(node: Element, links: ReadonlyMap<string, PackageRelationship>, kind: "drawing" | "chart") {
  const link = links.get(node.getAttributeNS(relationshipNs, "id") ?? "");
  return link?.path && link.type === `${relationshipNs}/${kind}` && hasKnownAttributes(node, [], true) && hasKnownChildren(node, [])
    && hasKnownAttributes(link.element, ["Id", "Type", "Target", "TargetMode"]) && hasKnownChildren(link.element, [])
    && ["", "Internal"].includes(link.element.getAttribute("TargetMode") ?? "")
    ? { id: link.id, path: link.path }
    : undefined;
}

/** @param node - Frame transform. @returns Whether rectangular placement is fully expressed by its anchors. */
function isAnchorTransform(node: Element): boolean {
  if (!hasKnownAttributes(node, []) || !hasKnownChildren(node, ["off", "ext"], drawingMainNamespace)) return false;
  return children(node).every(part => hasKnownChildren(part, [])
    && hasKnownAttributes(part, part.localName === "off" ? ["x", "y"] : ["cx", "cy"])
    && Array.from(part.attributes).filter(attr => !attr.namespaceURI).every(attr => attr.value === "0"));
}

/**
 * @param parts - Local OPC archive.
 * @param path - Worksheet part path.
 * @param worksheet - Parsed worksheet.
 * @param sheetId - Workbook sheet identity.
 * @param sheets - Workbook worksheet names by lowercase spelling.
 * @param hyperlinkRelations - Independently managed external cell links in the same worksheet.
 * @param image - Bounded raster resolver.
 * @param theme - Workbook shape style references.
 * @param register - Associates validated picture bytes with reusable workbook media.
 * @param layout - Native worksheet metrics.
 * @returns Exclusive native drawing graph if every drawing is safe to re-author.
 */
export function readXlsxDrawingGraph(parts: Readonly<Record<string, Uint8Array>>, path: string, worksheet: Element,
  sheetId: string, sheets: ReadonlyMap<string, string>, hyperlinkRelations: ReadonlySet<string> | undefined,
  image: XlsxImageAssetReader, theme: XlsxWorksheetShapeTheme, register: Parameters<typeof readEditableXlsxPicture>[6],
  layout: XlsxDrawingLayout): XlsxDrawingGraph | undefined {
  try {
    const reference = child(worksheet, "drawing");
    if (!reference || reference.namespaceURI !== worksheet.namespaceURI || children(worksheet, "drawing").length !== 1) return;
    const links = drawingPartRelationships(parts, path);
    const drawingLink = chartLink(reference, links, "drawing");
    if (!drawingLink || links.size - (hyperlinkRelations?.size ?? 0) !== 1) return;
    const drawingPath = drawingLink.path;
    const drawing = rootOf(parsePart(parts[drawingPath], drawingPath), drawingNamespace, "wsDr");
    const relations = drawingPartRelationships(parts, drawingPath);
    const anchors = children(drawing);
    if (!anchors.length || anchors.length > 512 || !hasKnownAttributes(drawing, [])) return;

    const result: XlsxChartPart[] = [];
    const pictures: XlsxPicturePart[] = [];
    const shapes: XlsxShapePart[] = [];
    const connectors: { readonly node: Element; readonly object: Element; readonly order: number }[] = [];
    const unique = new Set<string | number>();
    const usedRelations = new Set<string>();
    const mixed = anchors.some(node => child(node, "pic") || child(node, "sp") || child(node, "cxnSp"));
    /** @param part - Shape candidate in the native part. @returns Whether its identity is safe to edit. */
    function addShape(part: XlsxShapePart | undefined): boolean {
      if (!part || unique.has(part.frameId) || unique.has(part.shape.id)) return false;
      unique.add(part.shape.id);
      unique.add(part.frameId);
      shapes.push(part);
      return true;
    }
    for (const [order, node] of anchors.entries()) {
      if (node.localName !== "twoCellAnchor" || node.namespaceURI !== drawingNamespace || !hasKnownAttributes(node, ["editAs"])
        || !["", "twoCell"].includes(node.getAttribute("editAs") ?? "") || !hasKnownChildren(node, ["from", "to", "graphicFrame", "pic", "sp", "cxnSp", "clientData"])) return;
      const from = chartMarker(child(node, "from")), to = chartMarker(child(node, "to"));
      const client = child(node, "clientData");
      if (!from || !to || !client || !hasKnownAttributes(client, []) || !hasKnownChildren(client, [])) return;
      const pic = child(node, "pic"), shape = child(node, "sp"), connector = child(node, "cxnSp"), chartFrame = child(node, "graphicFrame");
      if ([pic, shape, connector, chartFrame].filter(Boolean).length !== 1) return;
      if (connector) {
        connectors.push({ node, object: connector, order });
        continue;
      }
      if (shape) {
        if (!addShape(readWorksheetShape(node, shape, sheetId, order, theme, layout))) return;
        continue;
      }
      if (pic) {
        const part = readEditableXlsxPicture(node, pic, sheetId, order, relations, image, register, layout);
        if (!part || unique.has(part.frameId) || unique.has(part.picture.id)) return;
        unique.add(part.frameId);
        unique.add(part.picture.id);
        usedRelations.add(part.relationshipId);
        pictures.push(part);
        continue;
      }
      const frame = child(node, "graphicFrame"), nonvisual = frame && child(frame, "nvGraphicFramePr"), props = nonvisual && child(nonvisual, "cNvPr");
      const xfrm = frame && child(frame, "xfrm");
      const frameProps = nonvisual && child(nonvisual, "cNvGraphicFramePr");
      const graphic = frame && child(frame, "graphic"), data = graphic && child(graphic, "graphicData"), target = data && child(data, "chart");
      if (!frame || !nonvisual || !props || !xfrm || !frameProps || !graphic || !data || !target
        || !hasKnownAttributes(frame, ["macro"]) || frame.getAttribute("macro")
        || !hasKnownChildren(frame, ["nvGraphicFramePr", "xfrm", "graphic"], drawingNamespace, { graphic: drawingMainNamespace })
        || !hasKnownAttributes(nonvisual, []) || !hasKnownChildren(nonvisual, ["cNvPr", "cNvGraphicFramePr"])
        || !hasKnownAttributes(frameProps, []) || !hasKnownChildren(frameProps, []) || !isAnchorTransform(xfrm)
        || !hasKnownAttributes(graphic, []) || !hasKnownChildren(graphic, ["graphicData"])
        || data.getAttribute("uri") !== chartNamespace || !hasKnownAttributes(data, ["uri"]) || !hasKnownChildren(data, ["chart"], chartNamespace)) return;
      const frameId = readIndex(props, "id"), frameName = props.getAttribute("name") ?? "";
      const id = drawingCreationId(props, ["id", "name"]), link = chartLink(target, relations, "chart");
      if (!frameId || id === null || !link || unique.has(link.path) || unique.has(frameId)
        || (id !== undefined && unique.has(id)) || drawingPartRelationships(parts, link.path).size) return;
      const space = rootOf(parsePart(parts[link.path], link.path), chartNamespace, "chartSpace");
      const chart = readXlsxChartDefinition(space, id ?? uuidv4(), { sheetId, from, to }, sheets);
      if (!chart) return;
      unique.add(link.path);
      unique.add(frameId);
      unique.add(chart.id);
      usedRelations.add(link.id);
      result.push({ chart: mixed ? { ...chart, order } : chart, path: link.path, frameId, frameName, relationshipId: link.id });
    }
    if (relations.size !== usedRelations.size) return;
    // Native references address the whole drawing part, including shapes painted after the line.
    const targets = new Map(shapes.map(({ shape, frameId }) => [frameId, shape.id]));
    for (const { node, object, order } of connectors) {
      if (!addShape(readWorksheetShape(node, object, sheetId, order, theme, layout, false, targets))) return;
    }
    assertWorkbookShapeConnectionGraph(new Map(shapes.map(({ shape }) => [shape.id, shape])));
    shapes.sort((a, b) => a.shape.order - b.shape.order);
    return { worksheetPath: path, drawingPath, relationshipId: drawingLink.id, parts: result, pictures, shapes };
  } catch { /* Preserve unknown and unreadable relationships in the downloaded original. */ }
}
