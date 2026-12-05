import { copyWorkbookFloatingPicture, workbookFixedPictureAnchor, type WorkbookDrawingAnchor } from "@quirekit/workbook";
import type { Element } from "@xmldom/xmldom";
import { v4 as uuidv4 } from "uuid";
import type { XlsxImageAssetReader } from "../image/types";
import { hasKnownAttributes, hasKnownChildren } from "../opc/shape";
import type { PackageRelationship } from "../opc/types";
import { child, children, readIndex, relationshipNs } from "../opc/xml";
import { drawingCreationId } from "./identity";
import { pictureDiagramExtension, readPictureDiagram } from "./diagram";
import type { XlsxEditableGroupMember } from "./group/types";
import { drawingMainNamespace, drawingNamespace, emuPerCssPixel } from "./namespaces";
import { readDrawingPicture, readDrawingPictureContent } from "./picture";
import { drawingElement } from "./placement/anchor";
import { readXlsxDrawingTransformRect } from "./placement/transform";
import type { XlsxDrawingLayout } from "./placement/types";
import type { XlsxPicturePart } from "./types";

/** @param node - Candidate element. @param attributes - Modeled attributes.
 * @param members - Modeled children. @param namespace - Child namespace override.
 * @returns Whether the available element is entirely represented by the picture writer. */
function known(node: Element | undefined, attributes: readonly string[], members: readonly string[] = [], namespace?: string): node is Element {
  return Boolean(node && hasKnownAttributes(node, attributes) && hasKnownChildren(node, members, namespace));
}

/** @param pic - Native picture. @param fill - Direct bitmap fill. @returns Its local embed relationship ID, when no extra fill data would be lost. */
function pictureRelationship(pic: Element, fill: Element | undefined): string | undefined {
  if (!known(pic, [], ["nvPicPr", "blipFill", "spPr"]) || !known(fill, [], ["blip", "srcRect", "stretch"], drawingMainNamespace)) return;
  const blip = child(fill, "blip"), stretch = child(fill, "stretch"), source = child(fill, "srcRect");
  if (!blip || !hasKnownChildren(blip, []) || Array.from(blip.attributes).some(attr =>
    attr.namespaceURI !== "http://www.w3.org/2000/xmlns/" && (attr.namespaceURI !== relationshipNs || attr.localName !== "embed"))) return;
  if (source && !known(source, ["l", "t", "r", "b"])) return;
  if (!known(stretch, [], ["fillRect"]) || !known(child(stretch, "fillRect"), [])) return;
  return blip.getAttributeNS(relationshipNs, "embed") || undefined;
}

/** @param shape - Native properties. @returns Whether the two anchor markers fully describe the rectangular frame. */
function knownShape(shape: Element | undefined): boolean {
  if (!known(shape, [], ["xfrm", "prstGeom"], drawingMainNamespace)) return false;
  const transform = child(shape, "xfrm"), geometry = child(shape, "prstGeom");
  if (transform && (!known(transform, ["flipH", "flipV", "rot"], ["off", "ext"])
    || ["flipH", "flipV"].some(attr => transform.hasAttribute(attr) && !["0", "1", "true", "false"].includes(transform.getAttribute(attr)!))
    || children(transform).some(part => !known(part, part.localName === "off" ? ["x", "y"] : ["cx", "cy"])
      || Array.from(part.attributes).filter(attr => !attr.namespaceURI).some(attr => !/^-?\d+$/u.test(attr.value))))) return false;
  if (!known(geometry, ["prst"], ["avLst"]) || geometry.getAttribute("prst") !== "rect") return false;
  const adjustments = child(geometry, "avLst");
  return !adjustments || known(adjustments, []);
}

/**
 * @param node - Strict native placement or the resolved anchor within a group.
 * @param pic - Its native picture element.
 * @param sheetId - Worksheet owner.
 * @param order - Native stacking position.
 * @param relations - Local drawing relationships.
 * @param image - Raster reader with existing byte and pixel limits.
 * @param register - Associates media bytes with a workbook resource ID by package path.
 * @param layout - Native worksheet metrics.
 * @param member - Resolved placement and ancestry when the picture is nested.
 * @returns A simple native rectangular picture with fully mapped properties.
 */
export function readEditableXlsxPicture(node: Element | WorkbookDrawingAnchor, pic: Element, sheetId: string, order: number,
  relations: ReadonlyMap<string, PackageRelationship>, image: XlsxImageAssetReader,
  register: (path: string, asset: NonNullable<ReturnType<XlsxImageAssetReader>>) => string, layout: XlsxDrawingLayout,
  member?: XlsxEditableGroupMember): XlsxPicturePart | undefined {
  const relationshipId = pictureRelationship(pic, child(pic, "blipFill"));
  const relation = relationshipId && relations.get(relationshipId);
  if (!relationshipId || !relation || !relation.path || relation.type !== relationshipNs + "/image"
    || !hasKnownAttributes(relation.element, ["Id", "Type", "Target", "TargetMode"]) || !hasKnownChildren(relation.element, [])
    || !["", "Internal"].includes(relation.element.getAttribute("TargetMode") ?? "")) return;
  const nonvisual = child(pic, "nvPicPr");
  const props = nonvisual && child(nonvisual, "cNvPr"), locking = nonvisual && child(nonvisual, "cNvPicPr");
  if (!known(nonvisual, [], ["cNvPr", "cNvPicPr"], drawingNamespace) || !props || !known(locking, [], ["picLocks"], drawingMainNamespace)
    || !knownShape(child(pic, "spPr"))) return;
  const lock = child(locking, "picLocks");
  if (lock && (!known(lock, ["noChangeAspect"]) || !["1", "true"].includes(lock.getAttribute("noChangeAspect") ?? ""))) return;
  const embedded = pictureDiagramExtension(props);
  const id = drawingCreationId(props, ["id", "name", "descr"], embedded?.element);
  const frameId = readIndex(props, "id");
  const resolved = "sheetId" in node
    ? { anchor: node, picture: readDrawingPictureContent(pic, relations, image) }
    : readDrawingPicture(node, pic, sheetId, order, relations, image, layout);
  if (!frameId || id === null || !resolved?.picture) return;
  const { asset, ...appearance } = resolved.picture;
  const source = embedded && readPictureDiagram(embedded.kind, embedded.element, asset);
  if (embedded && !source) return;
  const fixed = !("sheetId" in node) && (node.localName === "oneCellAnchor" || node.getAttribute("editAs") === "oneCell");
  let anchor = resolved.anchor;
  if (fixed) {
    const transform = drawingElement(drawingElement(pic, "spPr", drawingNamespace), "xfrm");
    const sameCell = anchor.from.row === anchor.to.row && anchor.from.column === anchor.to.column;
    const size = (!sameCell && readXlsxDrawingTransformRect(transform)) || layout().bounds(anchor);
    anchor = workbookFixedPictureAnchor(anchor, { width: size.width / emuPerCssPixel, height: size.height / emuPerCssPixel });
  }
  const picture = copyWorkbookFloatingPicture({
    ...appearance, anchor, order, id: id ?? uuidv4(), ...(fixed && { resizeWithCells: false }),
    name: props.getAttribute("name") ?? "", assetId: register(relation.path, asset), ...(embedded && { [embedded.kind]: source }),
    ...(member && { groupPath: member.groupPath, rotation: member.rotation, flipHorizontal: member.mirrored !== Boolean(appearance.flipHorizontal) })
  });
  return { picture, path: relation.path, relationshipId, frameId };
}
