import { strToU8 } from "fflate";
import type { WorkbookDrawingGroupRef } from "@quirekit/workbook";
import { child, children, packageRelationshipNs, parsePart, relationshipNs, rootOf, spreadNs, writePart } from "../../opc/xml";
import { writePictureDiagram } from "../diagram";
import { writeXlsxDrawingGroup } from "../group/write";
import { chartNamespace, creationIdNamespace, drawingMainNamespace, drawingNamespace } from "../namespaces";
import type { XlsxDrawingAxes } from "../placement/types";
import type { XlsxChartPart, XlsxDrawingFrame, XlsxPicturePart, XlsxShapePart } from "../types";
import { drawingTransformXml, writeXlsxDrawingPlacement } from "../placement/transform";
import { drawingAnchorXml, drawingCreationIdXml, fixedPictureAnchorXml } from "./anchor";
import { shapeFrame } from "./shapes";
import { chartXmlText } from "./text";
import { writeXlsxSlicerFrame } from "../slicer/write";

/** @param part - Planned native chart and its identifiers. @returns One anchored native graphic frame. */
function frame({ chart, frameId, frameName, relationshipId }: XlsxChartPart): string {
  const identity = drawingCreationIdXml(chart.id);
  const props = `<xdr:nvGraphicFramePr><xdr:cNvPr id="${frameId}" name="${chartXmlText(frameName)}">${identity}</xdr:cNvPr><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr>`;
  const transform = "<xdr:xfrm><a:off x=\"0\" y=\"0\"/><a:ext cx=\"0\" cy=\"0\"/></xdr:xfrm>";
  const content = `<a:graphic><a:graphicData uri="${chartNamespace}"><c:chart r:id="${chartXmlText(relationshipId)}"/></a:graphicData></a:graphic>`;
  return drawingAnchorXml(chart.anchor, `<xdr:graphicFrame>${props}${transform}${content}</xdr:graphicFrame>`);
}

/** @param part - Planned native floating picture. @param bytes - Native preview bytes. @param axes - Current worksheet geometry.
 * @returns Image with its raster relationship and native placement. */
function pictureFrame({ picture, frameId, relationshipId }: XlsxPicturePart, bytes: Uint8Array, axes?: XlsxDrawingAxes) {
  const { id, name, alt, crop, flipHorizontal, flipVertical, anchor, rotation } = picture;
  const description = alt ? ` descr="${chartXmlText(alt)}"` : "";
  const metadata = writePictureDiagram(picture, bytes);
  const props = `<xdr:nvPicPr><xdr:cNvPr id="${frameId}" name="${chartXmlText(name)}"${description}>${drawingCreationIdXml(id, metadata)}</xdr:cNvPr><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr>`;
  const inset = crop ? `<a:srcRect l="${Math.round(crop.left * 100000)}" t="${Math.round(crop.top * 100000)}" r="${Math.round(crop.right * 100000)}" b="${Math.round(crop.bottom * 100000)}"/>` : "";
  const fill = `<xdr:blipFill><a:blip r:embed="${chartXmlText(relationshipId)}"/>${inset}<a:stretch><a:fillRect/></a:stretch></xdr:blipFill>`;
  const fixed = picture.resizeWithCells === false;
  const placement = fixed ? { anchor } : writeXlsxDrawingPlacement(anchor, rotation, axes);
  const frame = placement.frame ?? ((fixed || picture.groupPath) && axes?.bounds(anchor));
  const guide = drawingTransformXml(rotation, frame, flipHorizontal, flipVertical);
  return { anchor: placement.anchor, frame,
    xml: `<xdr:pic>${props}${fill}<xdr:spPr>${guide}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic>` };
}

/** @param parts - Native frames in painting order. @param media - Package entries containing native picture previews.
 * @param axes - Saved worksheet dimensions for rotated or grouped objects. @param groupId - Native ID allocator for groups.
 * @returns The shared worksheet drawing. */
export function writeXlsxDrawing(parts: readonly XlsxDrawingFrame[], media: Readonly<Record<string, Uint8Array>>, axes: XlsxDrawingAxes | undefined,
  groupId: (group: WorkbookDrawingGroupRef) => number): Uint8Array {
  const targets = new Map(parts.flatMap(part => "shape" in part && !part.shape.connector ? [[part.shape.id, part] as const] : []));
  const groups = new Map<string, (XlsxShapePart | XlsxPicturePart)[]>();
  /** @param part - Native shape or picture. @returns Content without a wrapping worksheet anchor. */
  const object = (part: XlsxShapePart | XlsxPicturePart) => "shape" in part ? shapeFrame(part, targets, axes) : pictureFrame(part, media[part.path]!, axes);
  /** @param part - Native shape or picture. @returns Its saved group ancestry. */
  const path = (part: XlsxShapePart | XlsxPicturePart) => ("shape" in part ? part.shape : part.picture).groupPath;
  for (const part of parts) {
    if ("chart" in part || "slicer" in part) continue;
    const id = path(part)?.[0]?.id;
    if (!id) continue;
    const members = groups.get(id);
    if (members) members.push(part);
    else groups.set(id, [part]);
  }
  const xml = parts.map(part => {
    if ("chart" in part) return frame(part);
    if ("slicer" in part) return writeXlsxSlicerFrame(part);
    const root = path(part)?.[0];
    if (root) {
      const members = groups.get(root.id)!;
      // A native group occupies one anchor. Source slicer positions cannot split its members.
      if (members.at(-1) !== part) return "";
      if (!axes) throw new Error("保存绘图组合需要工作表的尺寸。");
      const contents = members.map(member => {
        const placed = object(member);
        return { xml: placed.xml, frame: placed.frame!, path: path(member)! };
      });
      return writeXlsxDrawingGroup(contents, ("shape" in part ? part.shape : part.picture).anchor.sheetId, axes, groupId);
    }
    const { anchor, xml, frame: transformed } = object(part);
    if ("picture" in part && part.picture.resizeWithCells === false) return fixedPictureAnchorXml(anchor.from, transformed!, xml);
    return drawingAnchorXml(anchor, xml);
  }).join("");
  return strToU8(`<xdr:wsDr xmlns:xdr="${drawingNamespace}" xmlns:a="${drawingMainNamespace}" xmlns:c="${chartNamespace}" xmlns:r="${relationshipNs}" xmlns:a16="${creationIdNamespace}">${xml}</xdr:wsDr>`);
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
