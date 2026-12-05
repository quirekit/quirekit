import type { Element } from "@xmldom/xmldom";
import { assertWorkbookDrawingGroups, assertWorkbookShapeConnectionGraph, copyWorkbookFloatingShape, type WorkbookDrawingAnchor,
  type WorkbookDrawingPoint } from "@quirekit/workbook";
import { v4 as uuidv4 } from "uuid";
import type { XlsxImageAssetReader } from "../image/types";
import type { PackageRelationship } from "../opc/types";
import { child, children, parsePart, readIndex, relationshipNs, rootOf } from "../opc/xml";
import { readXlsxChartDefinition } from "./definition/read";
import { readEditableXlsxGroup } from "./group/editable";
import type { XlsxEditableGroupMember } from "./group/types";
import { chartNamespace, drawingMainNamespace, drawingNamespace } from "./namespaces";
import { readDrawingMarker } from "./placement/marker";
import { drawingPartRelationships } from "./read";
import { hasKnownAttributes, hasKnownChildren } from "../opc/shape";
import { readEditableXlsxPicture } from "./editable-picture";
import { readWorksheetShape } from "./shapes/read";
import type { XlsxWorksheetShapeTheme } from "./shapes/types";
import { drawingCreationId } from "./identity";
import { readXlsxSlicerFrame } from "./slicer/read";
import type { XlsxSlicerFrame } from "./slicer/types";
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
    const slicers: XlsxSlicerFrame[] = [];
    const connectors: { readonly node: Element | WorkbookDrawingAnchor; readonly object: Element; readonly order: number;
      readonly member?: XlsxEditableGroupMember | undefined }[] = [];
    const unique = new Set<string | number>();
    const groupFrames = new Map<string, number>();
    const usedRelations = new Set<string>();
    const mixed = anchors.some(node => child(node, "pic") || child(node, "sp") || child(node, "cxnSp") || child(node, "AlternateContent") || child(node, "grpSp"));
    /** @param part - Shape candidate in the native part. @param member - Resolved group pose. @returns Whether the shape is safe to edit. */
    function addShape(part: XlsxShapePart | undefined, member?: XlsxEditableGroupMember): boolean {
      if (!part || unique.has(part.frameId) || unique.has(part.shape.id)) return false;
      unique.add(part.shape.id);
      unique.add(part.frameId);
      if (member) {
        const { shape } = part;
        const connector = shape.connector && member.mirrored
          ? { ...shape.connector, flipHorizontal: !shape.connector.flipHorizontal } : shape.connector;
        part = { ...part, shape: copyWorkbookFloatingShape({ ...shape, groupPath: member.groupPath, rotation: member.rotation, connector }) };
      }
      shapes.push(part);
      return true;
    }

    /** @param placement - Worksheet anchor or a resolved child frame. @param object - Picture, shape or connector.
     * @param order - Paint order across all leaves. @param member - Resolved geometry and group hierarchy.
     * @returns Whether this object can be fully represented in the workbook. */
    function addObject(placement: Element | WorkbookDrawingAnchor, object: Element, order: number,
      member?: XlsxEditableGroupMember): boolean {
      if (object.localName === "cxnSp") {
        connectors.push({ node: placement, object, order, member });
        return true;
      }
      if (object.localName === "sp") return addShape(readWorksheetShape(placement, object, sheetId, order, theme, layout), member);
      const part = readEditableXlsxPicture(placement, object, sheetId, order, relations, image, register, layout, member);
      if (!part || unique.has(part.frameId) || unique.has(part.picture.id)) return false;
      unique.add(part.frameId);
      unique.add(part.picture.id);
      usedRelations.add(part.relationshipId);
      pictures.push(part);
      return true;
    }

    let nextOrder = 0;
    for (const node of anchors) {
      const order = nextOrder++;
      if (child(node, "AlternateContent")) {
        const slicer = readXlsxSlicerFrame(node, sheetId, order);
        if (!slicer || unique.has(slicer.frameId) || unique.has(slicer.id)) return;
        slicers.push(slicer);
        unique.add(slicer.frameId);
        unique.add(slicer.id);
        continue;
      }
      const oneCell = node.localName === "oneCellAnchor", editAs = node.getAttribute("editAs") ?? "";
      if (node.namespaceURI !== drawingNamespace || !hasKnownAttributes(node, oneCell ? [] : ["editAs"])) return;
      const from = chartMarker(child(node, "from"));
      const client = child(node, "clientData");
      if (!from || !client || !hasKnownAttributes(client, []) || !hasKnownChildren(client, [])) return;
      if (oneCell || node.localName === "twoCellAnchor" && editAs === "oneCell") {
        if (!hasKnownChildren(node, ["from", oneCell ? "ext" : "to", "pic", "clientData"])) return;
        const size = child(node, oneCell ? "ext" : "to"), picture = child(node, "pic");
        const known = oneCell ? size && hasKnownAttributes(size, ["cx", "cy"]) && hasKnownChildren(size, []) : chartMarker(size);
        if (!known || !picture || !addObject(node, picture, order)) return;
        continue;
      }
      if (node.localName !== "twoCellAnchor" || !["", "twoCell"].includes(editAs)
        || !hasKnownChildren(node, ["from", "to", "graphicFrame", "pic", "sp", "cxnSp", "grpSp", "clientData"])) return;
      const to = chartMarker(child(node, "to"));
      if (!to) return;
      const pic = child(node, "pic"), shape = child(node, "sp"), connector = child(node, "cxnSp"), chartFrame = child(node, "graphicFrame");
      const group = child(node, "grpSp");
      if ([pic, shape, connector, chartFrame, group].filter(Boolean).length !== 1) return;
      if (group) {
        const placed = readEditableXlsxGroup(group, node, sheetId, layout);
        if (!placed) return;
        for (const [id, frameId] of placed.groupFrames) {
          if (unique.has(id) || unique.has(frameId)) return;
          unique.add(id);
          unique.add(frameId);
          groupFrames.set(id, frameId);
        }
        for (const [index, member] of placed.members.entries()) {
          if (!addObject(member.anchor, member.object, order + index, member)) return;
        }
        nextOrder += placed.members.length - 1;
        continue;
      }
      const object = pic ?? shape ?? connector;
      if (object) {
        if (!addObject(node, object, order)) return;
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
    for (const { node, object, order, member } of connectors) {
      if (!addShape(readWorksheetShape(node, object, sheetId, order, theme, layout, false, targets), member)) return;
    }
    assertWorkbookShapeConnectionGraph(new Map(shapes.map(({ shape }) => [shape.id, shape])));
    assertWorkbookDrawingGroups(result.map(({ chart }) => chart), pictures.map(({ picture }) => picture), shapes.map(({ shape }) => shape));
    shapes.sort((a, b) => a.shape.order - b.shape.order);
    return { worksheetPath: path, drawingPath, relationshipId: drawingLink.id, parts: result, pictures, shapes, slicers,
      ...(groupFrames.size && { groupFrames }) };
  } catch { /* Preserve unknown and unreadable relationships in the downloaded original. */ }
}
