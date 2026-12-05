import { maximumWorkbookDrawingGroupDepth, maximumWorkbookPictures, maximumWorkbookShapes,
  type WorkbookDrawingGroupRef } from "@quirekit/workbook";
import type { Element } from "@xmldom/xmldom";
import { v4 as uuidv4 } from "uuid";
import { hasKnownAttributes, hasKnownChildren } from "../../opc/shape";
import { child, children, isTrue, readIndex } from "../../opc/xml";
import { drawingCreationId } from "../identity";
import { drawingMainNamespace, drawingNamespace } from "../namespaces";
import { drawingElement } from "../placement/anchor";
import { compatibleDrawingAxes, readDrawingRotation, readXlsxDrawingPlacement, readXlsxDrawingTransformRect } from "../placement/transform";
import type { XlsxDrawingLayout } from "../placement/types";
import { composeXlsxGroupTransforms, xlsxGroupTransform } from "./transform";
import type { XlsxEditableGroupMember, XlsxGroupMatrix } from "./types";

/** @param node - Native group. @returns Geometry and identity if all group-level properties are mapped. */
function editableGroup(node: Element) {
  const nonvisual = drawingElement(node, "nvGrpSpPr", drawingNamespace), properties = drawingElement(node, "grpSpPr", drawingNamespace);
  const identity = nonvisual && child(nonvisual, "cNvPr"), kind = nonvisual && child(nonvisual, "cNvGrpSpPr");
  const transform = properties && drawingElement(properties, "xfrm");
  if (!nonvisual || !identity || !kind || !properties || !transform || !hasKnownAttributes(node, [])
    || children(node, "nvGrpSpPr").length !== 1 || children(node, "grpSpPr").length !== 1
    || !hasKnownAttributes(nonvisual, []) || !hasKnownChildren(nonvisual, ["cNvPr", "cNvGrpSpPr"])
    || !hasKnownAttributes(kind, []) || !hasKnownChildren(kind, [])
    || !hasKnownAttributes(properties, []) || !hasKnownChildren(properties, ["xfrm"], drawingMainNamespace)
    || !hasKnownAttributes(transform, ["rot", "flipH", "flipV"])
    || !hasKnownChildren(transform, ["off", "ext", "chOff", "chExt"], drawingMainNamespace)
    || children(transform).some(item => !hasKnownChildren(item, [])
      || !hasKnownAttributes(item, item.localName === "off" || item.localName === "chOff" ? ["x", "y"] : ["cx", "cy"]))
    || ["flipH", "flipV"].some(name => !["", "0", "1", "false", "true"].includes(transform.getAttribute(name) ?? ""))) return;
  const frameId = readIndex(identity, "id"), id = drawingCreationId(identity, ["id", "name"]);
  const frame = readXlsxDrawingTransformRect(transform), domain = readXlsxDrawingTransformRect(transform, false, true);
  const rotation = readDrawingRotation(transform);
  if (frameId && id !== null && frame && domain && rotation !== null) return { frameId, transform, frame, domain, rotation,
    flipH: isTrue(transform.getAttribute("flipH")), flipV: isTrue(transform.getAttribute("flipV")),
    group: { id: id ?? uuidv4(), name: identity.getAttribute("name") ?? "" } };
}

/** @param node - Native leaf. @param ancestors - Its containing coordinates projected into worksheet units.
 * @returns The member pose when the composed axes are orthogonal and can be represented as an editable drawing. */
function editableMemberPose(node: Element, ancestors: XlsxGroupMatrix) {
  const transform = drawingElement(drawingElement(node, "spPr", drawingNamespace), "xfrm");
  const connector = node.localName === "cxnSp";
  const frame = readXlsxDrawingTransformRect(transform, connector, false, connector), rotation = readDrawingRotation(transform);
  if (!frame || rotation === null) return;

  // Keep the leaf's own reflection in its content. The projected axes resolve the additional effect of its groups.
  const local = xlsxGroupTransform(frame, { ...frame, x: 0, y: 0 }, rotation, false, false);
  const [a, b, c, d, tx, ty] = composeXlsxGroupTransforms(ancestors, local);
  const along = Math.hypot(a, b), down = Math.hypot(c, d);
  if (!along || !down || Math.abs((a / along) * (c / down) + (b / along) * (d / down)) > 1e-9) return;
  const mirrored = (a / along) * (d / down) - (b / along) * (c / down) < 0;
  if (node.localName === "sp" && (mirrored || isTrue(transform?.getAttribute("flipH")) || isTrue(transform?.getAttribute("flipV")))) return;

  const width = frame.width * along, height = frame.height * down;
  const centerX = tx + (a * frame.width + c * frame.height) / 2;
  const centerY = ty + (b * frame.width + d * frame.height) / 2;
  const x = Math.round(centerX - width / 2), y = Math.round(centerY - height / 2);
  const right = Math.round(centerX + width / 2), bottom = Math.round(centerY + height / 2);
  if (![x, y, right, bottom].every(Number.isSafeInteger) || x < 0 || y < 0) return;
  const angle = Math.atan2(mirrored ? -b : b, mirrored ? -a : a) * 180 / Math.PI;
  return { frame: { x, y, width: right - x, height: bottom - y }, rotation: angle, mirrored };
}

/** @param root - Group stored in a two-cell anchor. @param placement - Native outer anchor.
 * @param sheetId - Worksheet identity. @param layout - Worksheet dimensions.
 * @returns An all-or-nothing editable flattening, with native IDs for the group nodes. */
export function readEditableXlsxGroup(root: Element, placement: Element, sheetId: string, layout: XlsxDrawingLayout) {
  const rootGroup = editableGroup(root);
  const anchor = rootGroup && readXlsxDrawingPlacement(placement, rootGroup.transform, sheetId, rootGroup.rotation, layout);
  if (!rootGroup || !anchor) return;
  // Use the producer's matching column metric when projecting both the group frame and its members' markers.
  const axes = compatibleDrawingAxes(layout, anchor, rootGroup.frame, false), rootFrame = axes.bounds(anchor);
  if (rootFrame.width <= 0 || rootFrame.height <= 0) return;

  const members: XlsxEditableGroupMember[] = [];
  const groupFrames = new Map<string, number>();
  const frameIds = new Set<number>();
  const maximumLeaves = maximumWorkbookPictures + maximumWorkbookShapes;
  let remaining = maximumLeaves * (maximumWorkbookDrawingGroupDepth + 1);
  /** @param node - Group in its parent coordinate space. @param path - Already validated ancestors.
   * @param parent - Transform from the containing plane into the worksheet. @returns Whether every child was decoded. */
  function visit(node: Element, path: readonly WorkbookDrawingGroupRef[], parent?: XlsxGroupMatrix): boolean {
    if (--remaining < 0 || path.length >= maximumWorkbookDrawingGroupDepth) return false;
    const info = parent ? editableGroup(node) : rootGroup;
    if (!info || frameIds.has(info.frameId) || groupFrames.has(info.group.id)) return false;
    groupFrames.set(info.group.id, info.frameId);
    frameIds.add(info.frameId);
    const groupPath = [...path, info.group];
    // Resolve the root against the worksheet. Deeper frames remain in the containing group's native coordinate units.
    const local = xlsxGroupTransform(parent ? info.frame : rootFrame, info.domain, info.rotation, info.flipH, info.flipV);
    const matrix = parent ? composeXlsxGroupTransforms(parent, local) : local;
    const before = members.length;
    for (const object of children(node)) {
      if (object.namespaceURI !== drawingNamespace) return false;
      if (object.localName === "nvGrpSpPr" || object.localName === "grpSpPr") continue;
      if (object.localName === "grpSp") {
        if (!visit(object, groupPath, matrix)) return false;
        continue;
      }
      if (--remaining < 0 || !["sp", "cxnSp", "pic"].includes(object.localName ?? "") || members.length >= maximumLeaves) return false;
      const pose = editableMemberPose(object, matrix);
      if (!pose) return false;
      members.push({ object, anchor: axes.anchor(sheetId, pose.frame), rotation: pose.rotation, mirrored: pose.mirrored, groupPath });
    }
    return members.length > before;
  }

  if (visit(root, [])) return { members, groupFrames };
}
