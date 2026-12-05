import type { WorkbookDrawingAnchor } from "@quirekit/workbook";
import type { Element } from "@xmldom/xmldom";
import { children, isTrue } from "../../opc/xml";
import { drawingNamespace, emuPerCssPixel } from "../namespaces";
import { readDrawingPictureContent } from "../picture";
import { drawingElement } from "../placement/anchor";
import { readDrawingRotation, readXlsxDrawingPlacement, readXlsxDrawingTransformRect } from "../placement/transform";
import { readWorksheetShape } from "../shapes/read";
import { composeXlsxGroupTransforms, xlsxGroupMemberFrame, xlsxGroupTransform } from "./transform";
import type { XlsxDrawingGroup, XlsxGroupMatrix, XlsxGroupMember, XlsxGroupReadOptions } from "./types";

const maximumGroupDepth = 16;
const maximumGroupNodes = 512;

/** @param group - Native group member. @returns Drawing metadata that may hide the whole subtree. */
function groupProps(group: Element): Element | undefined {
  return drawingElement(drawingElement(group, "nvGrpSpPr", drawingNamespace), "cNvPr", drawingNamespace);
}

/** @param group - Native group member. @returns Transform from its children to the containing frame. */
function groupTransform(group: Element): Element | undefined {
  return drawingElement(drawingElement(group, "grpSpPr", drawingNamespace), "xfrm");
}

/** @param options - Original worksheet and drawing-part services. @returns A preview reader with a shared traversal budget. */
export function createXlsxGroupReader({ sheetId, layout, shapeTheme, relationships, image, chart }: XlsxGroupReadOptions) {
  let remaining = maximumGroupNodes;

  /** @param node - One member with a native frame. @param parent - Its containing plane projected into root pixels.
   * @param anchor - Worksheet anchor of the preview group. @param order - The top-level paint position.
   * @returns Previewable content and its projected physical frame. */
  function member(node: Element, parent: XlsxGroupMatrix, anchor: WorkbookDrawingAnchor, order: number): XlsxGroupMember | undefined {
    const connector = node.localName === "cxnSp", graphic = node.localName === "graphicFrame";
    const transform = graphic ? drawingElement(node, "xfrm", drawingNamespace)
      : drawingElement(drawingElement(node, "spPr", drawingNamespace), "xfrm");
    const frame = readXlsxDrawingTransformRect(transform, connector), rotation = readDrawingRotation(transform);
    if (!frame || rotation === null) return;
    // Raster cropping and directed connector paths already include their own local reflection.
    const mirror = node.localName === "sp" || graphic;
    const matrix = xlsxGroupTransform(frame, { ...frame, x: 0, y: 0 }, rotation,
      mirror && isTrue(transform?.getAttribute("flipH")), mirror && isTrue(transform?.getAttribute("flipV")));
    const place = xlsxGroupMemberFrame(composeXlsxGroupTransforms(parent, matrix), frame.width, frame.height);
    if (!place) return;
    if (node.localName === "pic") {
      const picture = readDrawingPictureContent(node, relationships, image);
      return picture && { ...place, kind: "picture", picture };
    }
    if (graphic) {
      const preview = chart(node);
      return preview && { ...place, kind: "chart", preview };
    }
    if (node.localName === "sp" || connector) {
      const part = readWorksheetShape(anchor, node, sheetId, order, shapeTheme, layout, true);
      return part && { ...place, kind: "shape", shape: part.shape };
    }
  }

  /** @param group - Group contents in source paint order. @param parent - Child-coordinate plane mapped to CSS pixels.
   * @param anchor - Root worksheet frame. @param order - Root stacking position. @param depth - Current nesting level.
   * @param into - A single ordered sequence for the rendered group. */
  function collect(group: Element, parent: XlsxGroupMatrix, anchor: WorkbookDrawingAnchor, order: number, depth: number,
    into: XlsxGroupMember[]): void {
    if (depth > maximumGroupDepth) return;
    for (const child of children(group)) {
      if (remaining-- <= 0) return;
      if (child.namespaceURI !== drawingNamespace) continue;
      if (child.localName === "grpSp") {
        if (isTrue(groupProps(child)?.getAttribute("hidden"))) continue;
        const transform = groupTransform(child);
        const frame = readXlsxDrawingTransformRect(transform), domain = readXlsxDrawingTransformRect(transform, false, true);
        const rotation = readDrawingRotation(transform);
        if (!frame || !domain || rotation === null) continue;
        const matrix = xlsxGroupTransform(frame, domain, rotation, isTrue(transform?.getAttribute("flipH")), isTrue(transform?.getAttribute("flipV")));
        collect(child, composeXlsxGroupTransforms(parent, matrix), anchor, order, depth + 1, into);
      } else {
        const content = member(child, parent, anchor, order);
        if (content) into.push(content);
      }
    }
  }

  /** @param placement - Native worksheet anchor. @param group - Root group in this anchor.
   * @param order - Top-level stacking position. @returns Its bounded grouped drawing preview. */
  return (placement: Element, group: Element, order: number): XlsxDrawingGroup | undefined => {
    const props = groupProps(group);
    if (remaining-- <= 0 || isTrue(props?.getAttribute("hidden"))) return;
    const transform = groupTransform(group);
    const frame = readXlsxDrawingTransformRect(transform), domain = readXlsxDrawingTransformRect(transform, false, true);
    const rotation = readDrawingRotation(transform);
    if (!frame || !domain || rotation === null) return;
    const anchor = readXlsxDrawingPlacement(placement, transform, sheetId, rotation, layout);
    if (!anchor) return;
    const width = frame.width / emuPerCssPixel, height = frame.height / emuPerCssPixel;
    const matrix = xlsxGroupTransform({ x: 0, y: 0, width, height }, domain, rotation,
      isTrue(transform?.getAttribute("flipH")), isTrue(transform?.getAttribute("flipV")));
    const members: XlsxGroupMember[] = [];
    collect(group, matrix, anchor, order, 1, members);
    if (members.length) return { anchor, order, width, height, name: props?.getAttribute("name") ?? "", members };
  };
}
