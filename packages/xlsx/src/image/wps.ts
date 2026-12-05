import type { WorkbookCellImage } from "@quirekit/workbook";
import { readRelationships, relationshipsPath } from "../opc/relationships";
import { child, children, parsePart, relationshipNs, rootOf } from "../opc/xml";
import type { XlsxImageAssetReader } from "./types";

/** Namespace that owns the WPS sheet cell image registry. */
export const wpsCellImagesNs = "http://www.wps.cn/officeDocument/2017/etCustomData";
const spreadsheetDrawingNs = "http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing";
const drawingNs = "http://schemas.openxmlformats.org/drawingml/2006/main";

/** Relationship from a workbook to its WPS cell image registry. */
export const wpsCellImageRole = "http://www.wps.cn/officeDocument/2020/cellImage";

/** @param parts - Native package entries. @param owner - Resolved image registry path.
 * @param readAsset - Local raster resolver. @returns Unambiguous package-local images keyed by DISPIMG identifier. */
export function readWpsCellImages(parts: Readonly<Record<string, Uint8Array>>, owner: string,
  readAsset: XlsxImageAssetReader): ReadonlyMap<string, WorkbookCellImage> {
  const root = rootOf(parsePart(parts[owner], owner), wpsCellImagesNs, "cellImages");
  const result = new Map<string, WorkbookCellImage>();
  const entries = children(root, "cellImage");
  if (!entries.length) return result;

  const relsPath = relationshipsPath(owner);
  const relationships = readRelationships(parsePart(parts[relsPath], relsPath), owner);
  const seen = new Set<string>();
  for (const entry of entries) {
    const picture = entry.namespaceURI === wpsCellImagesNs && child(entry, "pic");
    if (!picture || picture.namespaceURI !== spreadsheetDrawingNs) continue;
    const identification = child(picture, "nvPicPr");
    const properties = identification && child(identification, "cNvPr");
    const id = properties?.namespaceURI === spreadsheetDrawingNs && properties.getAttribute("name");
    if (!id) continue;
    if (seen.has(id)) { result.delete(id); continue; }
    seen.add(id);
    const fill = child(picture, "blipFill");
    const blip = fill && child(fill, "blip");
    const relation = blip?.namespaceURI === drawingNs && blip.getAttributeNS(relationshipNs, "embed");
    const asset = relation ? readAsset(relationships.get(relation)) : undefined;
    if (!asset) continue;
    const alt = properties.getAttribute("descr") || undefined;
    result.set(id, Object.freeze({ asset, ...(alt && { alt }) }));
  }
  return result;
}
