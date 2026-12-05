import type { Document, Element } from "@xmldom/xmldom";
import { sameWorkbookChartContent, sameWorkbookFloatingPicture } from "@quirekit/workbook";
import { child, children, parsePart, rootOf, writePart } from "../../opc/xml";
import { creationIdExtension, creationIdNamespace, drawingMainNamespace, drawingNamespace } from "../namespaces";
import type { XlsxDrawingFrame, XlsxDrawingGraph } from "../types";
import { sameXlsxShape } from "./shapes";

/** @param document - Native drawing XML. @param anchor - Validated editable frame element.
 * @param id - Workbook identity for an imported object, persisted if it lacked a portable ID. */
function retainDrawingIdentity(document: Document, anchor: Element, id: string): void {
  const props = anchor.getElementsByTagNameNS(drawingNamespace, "cNvPr").item(0)!;
  if (props.getElementsByTagNameNS(creationIdNamespace, "creationId").length) return;
  const list = child(props, "extLst") ?? props.appendChild(document.createElementNS(drawingMainNamespace, "a:extLst"));
  const extension = document.createElementNS(drawingMainNamespace, "a:ext");
  extension.setAttribute("uri", creationIdExtension);
  const identity = document.createElementNS(creationIdNamespace, "a16:creationId");
  identity.setAttribute("id", `{${id.toUpperCase()}}`);
  extension.appendChild(identity);
  list.appendChild(extension);
}

/** @param graph - Original editable native drawing. @param bytes - Its unmodified drawing part.
 * @param frames - New paint order with existing frame identities.
 * @returns The drawing with only its native anchors reordered, or undefined for a changed frame. */
export function reorderXlsxDrawingAnchors(graph: XlsxDrawingGraph, bytes: Uint8Array,
  frames: readonly XlsxDrawingFrame[]): Uint8Array | undefined {
  if (graph.groupFrames?.size) return;
  const charts = new Map(graph.parts.map(part => [part.frameId, part]));
  const pictures = new Map(graph.pictures.map(part => [part.frameId, part]));
  const shapes = new Map(graph.shapes.map(part => [part.frameId, part.shape]));
  const slicers = new Map(graph.slicers.map(part => [part.frameId, part]));
  if (frames.length !== charts.size + pictures.size + shapes.size + slicers.size || frames.some(part => {
    if ("chart" in part) {
      const prior = charts.get(part.frameId);
      return !prior || prior.path !== part.path || prior.relationshipId !== part.relationshipId || !sameWorkbookChartContent(prior.chart, part.chart);
    }
    if ("picture" in part) {
      const prior = pictures.get(part.frameId);
      return !prior || prior.path !== part.path || prior.relationshipId !== part.relationshipId
        || !sameWorkbookFloatingPicture(prior.picture, { ...part.picture, order: prior.picture.order });
    }
    if ("shape" in part) {
      const prior = shapes.get(part.frameId);
      return !prior || !sameXlsxShape(prior, { ...part.shape, order: prior.order });
    }
    const prior = slicers.get(part.slicer.frameId);
    return !prior || prior.id !== part.slicer.id || prior.name !== part.slicer.name || prior.order !== part.slicer.order
      || JSON.stringify(prior.anchor) !== JSON.stringify(part.slicer.anchor);
  })) return;

  // The import graph already validated the identity and slot of every child anchor.
  // Move those elements without re-encoding their transforms, themes or relationship references.
  const original = [
    ...graph.parts.map((part, index) => ({ frameId: part.frameId, order: part.chart.order ?? index })),
    ...graph.pictures.map(part => ({ frameId: part.frameId, order: part.picture.order })),
    ...graph.shapes.map(part => ({ frameId: part.frameId, order: part.shape.order })),
    ...graph.slicers
  ].sort((left, right) => left.order - right.order);
  const document = parsePart(bytes, graph.drawingPath);
  const root = rootOf(document, drawingNamespace, "wsDr"), anchors = children(root);
  if (anchors.length !== original.length) return;
  const byId = new Map(original.map(({ frameId }, index) => [frameId, anchors[index]!]));
  for (const part of frames) {
    const anchor = byId.get("slicer" in part ? part.slicer.frameId : part.frameId)!;
    if (!("slicer" in part)) retainDrawingIdentity(document, anchor, ("shape" in part ? part.shape : "chart" in part ? part.chart : part.picture).id);
    root.appendChild(anchor);
  }
  return writePart(document);
}
