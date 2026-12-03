import { strToU8 } from "fflate";
import { child, children, packageRelationshipNs, parsePart, relationshipNs, rootOf, spreadNs, writePart } from "../../opc/xml";
import { chartNamespace, creationIdNamespace, drawingMainNamespace, drawingNamespace } from "../namespaces";
import type { XlsxDrawingAxes } from "../placement/types";
import type { XlsxChartPart, XlsxDrawingFrame, XlsxPicturePart } from "../types";
import { drawingTransformXml, writeXlsxDrawingPlacement } from "../placement/transform";
import { drawingAnchorXml, drawingCreationIdXml } from "./anchor";
import { shapeFrame } from "./shapes";
import { chartXmlText } from "./text";

/** @param part - Planned native chart and its identifiers. @returns One anchored native graphic frame. */
function frame({ chart, frameId, frameName, relationshipId }: XlsxChartPart): string {
  const identity = drawingCreationIdXml(chart.id);
  const props = `<xdr:nvGraphicFramePr><xdr:cNvPr id="${frameId}" name="${chartXmlText(frameName)}">${identity}</xdr:cNvPr><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr>`;
  const transform = "<xdr:xfrm><a:off x=\"0\" y=\"0\"/><a:ext cx=\"0\" cy=\"0\"/></xdr:xfrm>";
  const content = `<a:graphic><a:graphicData uri="${chartNamespace}"><c:chart r:id="${chartXmlText(relationshipId)}"/></a:graphicData></a:graphic>`;
  return drawingAnchorXml(chart.anchor, `<xdr:graphicFrame>${props}${transform}${content}</xdr:graphicFrame>`);
}

/** @param part - Planned native floating picture. @param axes - Current worksheet geometry. @returns Anchored image with its internal raster relationship. */
function pictureFrame({ picture, frameId, relationshipId }: XlsxPicturePart, axes?: XlsxDrawingAxes): string {
  const { id, name, alt, crop, flipHorizontal, flipVertical, anchor, rotation } = picture;
  const description = alt ? ` descr="${chartXmlText(alt)}"` : "";
  const props = `<xdr:nvPicPr><xdr:cNvPr id="${frameId}" name="${chartXmlText(name)}"${description}>${drawingCreationIdXml(id)}</xdr:cNvPr><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr>`;
  const inset = crop ? `<a:srcRect l="${Math.round(crop.left * 100000)}" t="${Math.round(crop.top * 100000)}" r="${Math.round(crop.right * 100000)}" b="${Math.round(crop.bottom * 100000)}"/>` : "";
  const fill = `<xdr:blipFill><a:blip r:embed="${chartXmlText(relationshipId)}"/>${inset}<a:stretch><a:fillRect/></a:stretch></xdr:blipFill>`;
  const placement = writeXlsxDrawingPlacement(anchor, rotation, axes);
  const guide = drawingTransformXml(rotation, placement.frame, flipHorizontal, flipVertical);
  return drawingAnchorXml(placement.anchor, `<xdr:pic>${props}${fill}<xdr:spPr>${guide}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic>`);
}

/** @param parts - Native frames in painting order. @param axes - Saved worksheet dimensions for rotated objects. @returns The shared worksheet drawing. */
export function writeXlsxDrawing(parts: readonly XlsxDrawingFrame[], axes?: XlsxDrawingAxes): Uint8Array {
  const targets = new Map(parts.flatMap(part => "shape" in part && !part.shape.connector ? [[part.shape.id, part] as const] : []));
  return strToU8(`<xdr:wsDr xmlns:xdr="${drawingNamespace}" xmlns:a="${drawingMainNamespace}" xmlns:c="${chartNamespace}" xmlns:r="${relationshipNs}" xmlns:a16="${creationIdNamespace}">${parts.map(part => "shape" in part ? shapeFrame(part, targets, axes) : "picture" in part ? pictureFrame(part, axes) : frame(part)).join("")}</xdr:wsDr>`);
}

/** @param entries - Known chart and image relations. @returns A single OPC relationship per local ID. */
export function writeXlsxDrawingRelationships(entries: readonly (XlsxChartPart | XlsxPicturePart)[]): Uint8Array {
  const links = new Map(entries.map(part => [part.relationshipId, part]));
  return strToU8(`<Relationships xmlns="${packageRelationshipNs}">${[...links.values()].map(part =>
    `<Relationship Id="${chartXmlText(part.relationshipId)}" Type="${relationshipNs}/${"picture" in part ? "image" : "chart"}" Target="/${chartXmlText(part.path.split("/").map(encodeURIComponent).join("/"))}"/>`
  ).join("")}</Relationships>`);
}

/** @param parts - Staged package files. @param path - Worksheet member. @param id - Desired drawing relationship, or undefined to remove it. */
export function writeWorksheetDrawing(parts: Record<string, Uint8Array>, path: string, id: string | undefined): void {
  const document = parsePart(parts[path], path);
  const root = rootOf(document, spreadNs, "worksheet");
  const previous = child(root, "drawing");
  if ((previous?.getAttributeNS(relationshipNs, "id") ?? undefined) === id) return;
  if (previous) root.removeChild(previous);
  if (id) {
    const member = document.createElementNS(spreadNs, "drawing");
    member.setAttributeNS(relationshipNs, "r:id", id);
    const after = children(root).find(node => ["legacyDrawing", "legacyDrawingHF", "picture", "oleObjects",
      "controls", "webPublishItems", "tableParts", "extLst"].includes(node.localName ?? ""));
    root.insertBefore(member, after ?? null);
  }
  parts[path] = writePart(document);
}
