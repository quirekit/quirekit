import type { Element } from "@xmldom/xmldom";
import { v4 as uuidv4 } from "uuid";
import { hasKnownAttributes, hasKnownChildren } from "../../opc/shape";
import { child, children, readIndex, relationshipNs } from "../../opc/xml";
import { decodeXlsxText } from "../../worksheet/text";
import { drawingCreationId } from "../identity";
import { drawingMainNamespace, drawingNamespace } from "../namespaces";
import { drawingElement, readDrawingAnchor } from "../placement/anchor";
import type { XlsxSlicerFrame } from "./types";
import { slicerCompatibilityNs, slicerDrawingFeatureNs, slicerDrawingNs } from "./xml";

/** @param root - Inert compatibility shape. @returns Whether it has no authored attachments or unsupported actions. */
function isSlicerFallback(root: Element): boolean {
  return [root, ...Array.from(root.getElementsByTagName("*"))].every(node =>
    (node.namespaceURI === drawingNamespace || node.namespaceURI === drawingMainNamespace)
    && !["extLst", "hlinkClick", "hlinkHover", "blip"].includes(node.localName ?? "")
    && !Array.from(node.attributes).some(attr => attr.namespaceURI === relationshipNs
      || (attr.localName === "macro" || attr.localName === "textlink") && attr.value !== ""));
}

/** @param node - Native anchor. @param sheetId - Worksheet identity. @param order - Visual stacking position.
 * @returns Editable native slicer anchor when the recognized graphic is complete. */
export function readXlsxSlicerFrame(node: Element, sheetId: string, order: number): XlsxSlicerFrame | undefined {
  const alternates = child(node, "AlternateContent");
  if (!alternates) return;
  const choice = child(alternates, "Choice"), fallback = child(alternates, "Fallback"), requires = choice?.getAttribute("Requires");
  if (node.namespaceURI !== drawingNamespace || !["twoCellAnchor", "oneCellAnchor"].includes(node.localName ?? "")
    || !["", "oneCell", "twoCell"].includes(node.getAttribute("editAs") ?? "") || !hasKnownAttributes(node, ["editAs"])
    || !hasKnownChildren(node, ["from", "to", "ext", "clientData", "AlternateContent"], drawingNamespace, { AlternateContent: slicerCompatibilityNs })
    || !choice || !requires || choice.lookupNamespaceURI(requires) !== slicerDrawingFeatureNs
    || !hasKnownAttributes(alternates, []) || !hasKnownChildren(alternates, ["Choice", "Fallback"])
    || !hasKnownAttributes(choice, ["Requires"]) || !hasKnownChildren(choice, ["graphicFrame"], drawingNamespace)
    || fallback && (!hasKnownAttributes(fallback, []) || !hasKnownChildren(fallback, ["sp"], drawingNamespace)
      || children(fallback).some(shape => !isSlicerFallback(shape)))) throw new Error("无效的切片器绘图分支。");
  const markers = children(node).filter(entry => entry !== alternates);
  if (markers.some(entry => entry.localName === "ext" ? !hasKnownAttributes(entry, ["cx", "cy"]) || !hasKnownChildren(entry, [])
    : !hasKnownAttributes(entry, []) || !hasKnownChildren(entry, entry.localName === "clientData" ? [] : ["col", "colOff", "row", "rowOff"])
      || children(entry).some(point => !hasKnownAttributes(point, []) || !hasKnownChildren(point, [])))) throw new Error("无效的切片器锚点。");
  const frame = child(choice, "graphicFrame"), metadata = frame && child(frame, "nvGraphicFramePr"), properties = metadata && child(metadata, "cNvPr");
  const transform = frame && child(frame, "xfrm");
  const graphic = drawingElement(frame, "graphic"), data = drawingElement(graphic, "graphicData"), ref = drawingElement(data, "slicer", slicerDrawingNs);
  const frameId = properties && readIndex(properties, "id"), name = decodeXlsxText(ref?.getAttribute("name") ?? "");
  const anchor = readDrawingAnchor(node, transform, sheetId);
  const id = properties && drawingCreationId(properties, ["id", "name"]);
  if (!frame || !metadata || !graphic || !data || !ref || !frameId || !name || !anchor || id === null
    || !hasKnownAttributes(frame, ["macro"]) || frame.getAttribute("macro")
    || !hasKnownChildren(frame, ["nvGraphicFramePr", "xfrm", "graphic"], drawingNamespace, { graphic: drawingMainNamespace })
    || !hasKnownAttributes(metadata, []) || !hasKnownChildren(metadata, ["cNvPr", "cNvGraphicFramePr"])
    || data.getAttribute("uri") !== slicerDrawingNs || !hasKnownChildren(graphic, ["graphicData"]) || !hasKnownAttributes(graphic, [])
    || !hasKnownChildren(data, ["slicer"], slicerDrawingNs) || !hasKnownAttributes(data, ["uri"])
    || !hasKnownAttributes(ref, ["name"]) || !hasKnownChildren(ref, [])) throw new Error("切片器绘图引用不完整。");
  return { id: id ?? uuidv4(), name, frameId, order, anchor };
}
