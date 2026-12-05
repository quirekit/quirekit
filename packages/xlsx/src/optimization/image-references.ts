import type { Element } from "@xmldom/xmldom";
import { drawingContentTypes, drawingMainNamespace, drawingNamespace } from "../drawing/namespaces";
import { drawingElement } from "../drawing/placement/anchor";
import { xlsxRichValueRelationNs } from "../image/native";
import { wpsCellImagesNs } from "../image/wps";
import { readRelationships, relationshipOwnerPath } from "../opc/relationships";
import { children, contentTypeNs, parsePart, relationshipNs } from "../opc/xml";
import type { XlsxOptimizationPackage } from "./types";

const nativeImageRelationship = relationshipNs + "/image";
const imageOwnerTypes = new Set([drawingContentTypes.drawing, "application/vnd.ms-excel.richvaluerel+xml", "application/vnd.wps-officedocument.cellimage+xml"]);

/** @param manifest - Native content type table. @returns MIME lookup using the part override before its extension default. */
function partTypes(manifest: Element) {
  const defaults = new Map<string, string>(), overrides = new Map<string, string>();
  for (const entry of children(manifest)) {
    if (entry.namespaceURI !== contentTypeNs) continue;
    const type = entry.getAttribute("ContentType")?.trim().toLowerCase() ?? "";
    if (entry.localName === "Default") defaults.set(entry.getAttribute("Extension")?.toLowerCase() ?? "", type);
    else if (entry.localName === "Override") overrides.set(decodeURIComponent(entry.getAttribute("PartName") ?? ""), type);
  }
  /** @param path - Normalized archive part name. @returns Its declared content type, when present. */
  return (path: string) => overrides.get("/" + path) ?? defaults.get(path.slice(path.lastIndexOf(".") + 1).toLowerCase());
}

/** @param element - Element referencing an OPC relationship. @returns Whether its image dimensions are independent of its placement. */
function stretchedPicture(element: Element): boolean {
  if (element.namespaceURI !== drawingMainNamespace || element.localName !== "blip") return false;
  const fill = element.parentNode as Element | null;
  if (fill?.namespaceURI !== drawingNamespace || fill.localName !== "blipFill") return false;
  const picture = fill.parentNode as Element | null;
  return picture?.namespaceURI === drawingNamespace && picture.localName === "pic"
    && Boolean(drawingElement(fill, "stretch")) && !drawingElement(fill, "tile");
}

/** @param parts - Source archive members. @param owner - Known part owning the image relationship.
 * @returns Every image use by relationship ID, including IDs disqualified by another use in the same part. */
function pictureReferences(parts: Readonly<Record<string, Uint8Array>>, owner: string): ReadonlyMap<string, boolean> {
  const references = new Map<string, boolean>();
  const document = parsePart(parts[owner], owner);
  const root = document.documentElement;
  const richValues = root?.namespaceURI === xlsxRichValueRelationNs && root.localName === "richValueRels";
  const drawings = root?.namespaceURI === drawingNamespace && root.localName === "wsDr"
    || root?.namespaceURI === wpsCellImagesNs && root.localName === "cellImages";
  if (!richValues && !drawings) return references;
  for (const element of Array.from(document.getElementsByTagName("*"))) {
    for (const attribute of Array.from(element.attributes)) {
      if (attribute.namespaceURI !== relationshipNs) continue;
      const known = richValues ? element.namespaceURI === xlsxRichValueRelationNs && element.localName === "rel"
        && element.parentNode === root && attribute.localName === "id"
        : attribute.localName === "embed" && stretchedPicture(element);
      const id = attribute.value;
      references.set(id, known && references.get(id) !== false);
    }
  }
  return references;
}

/** @param source - Retained workbook package. @returns Image parts whose incoming relationships all permit resampling. */
export function compressibleXlsxImageParts({ parts, manifest }: XlsxOptimizationPackage): ReadonlyMap<string, string> {
  const referenced = new Map<string, string | undefined>();
  try {
    const mime = partTypes(manifest);
    for (const path of Object.keys(parts)) {
      const owner = relationshipOwnerPath(path);
      if (owner === undefined) continue;
      const links = [...readRelationships(parsePart(parts[path], path), owner).values()].filter(link => link.path !== null);
      const references = imageOwnerTypes.has(mime(owner) ?? "") && links.some(link => link.type === nativeImageRelationship)
        ? pictureReferences(parts, owner) : undefined;
      // Any unknown consumer keeps the whole shared media part intact, even if another relationship is editable.
      for (const link of links) {
        const target = link.path!, type = mime(target);
        if (type !== "image/jpeg" && type !== "image/png") continue;
        const eligible = link.type === nativeImageRelationship && references?.get(link.id) === true;
        referenced.set(target, eligible && (!referenced.has(target) || referenced.get(target) === type) ? type : undefined);
      }
    }
  } catch { return new Map(); }
  return new Map([...referenced].flatMap(([path, type]) => type ? [[path, type]] : []));
}
