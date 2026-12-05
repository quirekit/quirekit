import type { Element } from "@xmldom/xmldom";
import type { WorkbookDrawingPicture, WorkbookPictureCrop } from "@quirekit/workbook";
import type { XlsxImageAssetReader } from "../image/types";
import type { PackageRelationship } from "../opc/types";
import { isTrue, relationshipNs } from "../opc/xml";
import type { XlsxFloatingPicture } from "../types";
import { drawingElement } from "./placement/anchor";
import { drawingNamespace } from "./namespaces";
import { readDrawingRotation, readXlsxDrawingPlacement } from "./placement/transform";
import type { XlsxDrawingLayout } from "./placement/types";

/** @param node - Relative DrawingML rectangle. @returns Margins, or null when malformed or outside the raster. */
function cropOf(node: Element | undefined): WorkbookPictureCrop | null {
  /** @param name - A margin attribute. @returns A fraction in the source image. */
  function fraction(name: string): number {
    const value = node?.getAttribute(name)?.trim();
    if (!value) return 0;
    if (/^\d+$/u.test(value)) return Number(value) / 100000;
    if (/^\d+(?:\.\d+)?%$/u.test(value)) return Number(value.slice(0, -1)) / 100;
    return NaN;
  }
  const left = fraction("l"), top = fraction("t"), right = fraction("r"), bottom = fraction("b");
  return left + right < 1 && top + bottom < 1 ? { left, top, right, bottom } : null;
}

/** @param pic - Source picture in an anchor or group. @param relationships - Resolved drawing relationships.
 * @param image - Bounded package-local media resolver. @returns The picture appearance independently of its placement. */
export function readDrawingPictureContent(pic: Element, relationships: ReadonlyMap<string, PackageRelationship>,
  image: XlsxImageAssetReader): WorkbookDrawingPicture | undefined {
  if (pic.namespaceURI !== drawingNamespace) return undefined;
  const properties = drawingElement(drawingElement(pic, "nvPicPr", drawingNamespace), "cNvPr", drawingNamespace);
  const shape = drawingElement(pic, "spPr", drawingNamespace);
  const transform = drawingElement(shape, "xfrm");
  const rotation = readDrawingRotation(transform);
  const preset = drawingElement(shape, "prstGeom")?.getAttribute("prst");
  if (isTrue(properties?.getAttribute("hidden")) || rotation === null
    || (preset && preset !== "rect") || drawingElement(shape, "custGeom")) return undefined;

  const fill = drawingElement(pic, "blipFill", drawingNamespace);
  const stretch = drawingElement(fill, "stretch");
  if (!stretch || drawingElement(fill, "tile")) return undefined;
  const inset = cropOf(drawingElement(stretch, "fillRect"));
  const crop = cropOf(drawingElement(fill, "srcRect"));
  if (!crop || !inset || Object.values(inset).some(Boolean)) return undefined;
  const id = drawingElement(fill, "blip")?.getAttributeNS(relationshipNs, "embed");
  const asset = id ? image(relationships.get(id)) : undefined;
  if (!asset) return undefined;
  const alt = properties?.getAttribute("descr") || properties?.getAttribute("title");
  return { asset, ...(rotation && { rotation }), ...(alt && { alt }), ...(Object.values(crop).some(Boolean) && { crop }),
    ...(isTrue(transform?.getAttribute("flipH")) && { flipHorizontal: true }),
    ...(isTrue(transform?.getAttribute("flipV")) && { flipVertical: true }) };
}

/** @param node - A worksheet anchor. @param pic - Its direct picture child. @param sheetId - Source sheet.
 * @param order - Zero-based source drawing order. @param relationships - Resolved drawing relationships.
 * @param image - Bounded package-local media resolver. @param layout - Native worksheet metrics. @returns A previewable floating raster. */
export function readDrawingPicture(node: Element, pic: Element, sheetId: string, order: number,
  relationships: ReadonlyMap<string, PackageRelationship>, image: XlsxImageAssetReader, layout: XlsxDrawingLayout): XlsxFloatingPicture | undefined {
  const picture = readDrawingPictureContent(pic, relationships, image);
  if (!picture) return;
  const transform = drawingElement(drawingElement(pic, "spPr", drawingNamespace), "xfrm");
  const anchor = readXlsxDrawingPlacement(node, transform, sheetId, picture.rotation ?? 0, layout);
  return anchor && { anchor, order, picture };
}
