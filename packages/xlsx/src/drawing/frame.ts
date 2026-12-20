import type { WorkbookDrawingPoint } from "@quirekit/workbook";
import type { Element } from "@xmldom/xmldom";
import type { PackageRelationship } from "../opc/types";
import { hasKnownAttributes, hasKnownChildren } from "../opc/shape";
import { child, children, readIndex, relationshipNs } from "../opc/xml";
import { readDrawingMarker } from "./placement/marker";
import { drawingCreationId } from "./identity";
import { chartNamespace, drawingMainNamespace, drawingNamespace } from "./namespaces";

/** @param node - Native cell corner. @returns Coordinates if all marker data can be preserved. */
export function chartMarker(node: Element | undefined): WorkbookDrawingPoint | null {
  if (!node || !hasKnownAttributes(node, []) || !hasKnownChildren(node, ["col", "colOff", "row", "rowOff"])
    || children(node).some(part => !hasKnownAttributes(part, []) || !hasKnownChildren(part, []))) return null;
  return readDrawingMarker(node);
}

/** @param node - Drawing or chart reference. @param links - Its OPC relationships. @param kind - Native relationship type.
 * @returns Identity and path of a known internal target. */
export function chartLink(node: Element, links: ReadonlyMap<string, PackageRelationship>, kind: "drawing" | "chart") {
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

/** @param node - Native anchored object. @param relations - Outgoing drawing relationships.
 * @returns A recognized chart frame and its unambiguous package target. */
export function readChartFrame(node: Element, relations: ReadonlyMap<string, PackageRelationship>) {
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
  if (!frameId || id === null || !link) return;
  return { id, link, frameId, frameName };
}
