import type { Element } from "@xmldom/xmldom";
import { createWorkbookImageAsset, type WorkbookRasterAsset } from "@quirekit/workbook";
import { createXlsxImageAssetReader } from "../../image/raster";
import { hasKnownAttributes, hasKnownChildren } from "../../opc/shape";
import type { PackageRelationship } from "../../opc/types";
import { children, relationshipNs, spreadNs } from "../../opc/xml";

/** @param parts - Retained XLSX members. @returns A raster catalog for the worksheets' native background relations. */
export function createXlsxWorksheetBackgroundImport(parts: Readonly<Record<string, Uint8Array>>) {
  const read = createXlsxImageAssetReader(parts);
  const resources = new Map<string, WorkbookRasterAsset>();
  const paths = new Map<string, string>();
  return {
    paths,
    /** @returns Local media, shared by all worksheets using the same part. */
    assets: () => resources.values(),
    /** @param worksheet - The retained worksheet. @param relationships - Its package relationships. @param managed - Modeled worksheet relationship IDs.
     * @returns A raster reference when the native picture and local relationship can be represented. */
    add(worksheet: Element, relationships: ReadonlyMap<string, PackageRelationship> | undefined, managed: Set<string>): string | undefined {
      const pictures = children(worksheet, "picture");
      const picture = pictures[0];
      if (pictures.length !== 1 || picture?.namespaceURI !== spreadNs || !hasKnownAttributes(picture, [], true)
        || !hasKnownChildren(picture, [])) return;
      const id = picture.getAttributeNS(relationshipNs, "id");
      if (!id) return;
      const relation = relationships?.get(id);
      if (!relation?.path || relation.type !== relationshipNs + "/image") return;
      let asset = resources.get(relation.path);
      if (!asset) {
        const raster = read(relation);
        if (!raster) return;
        // Independent readers of the same file must agree on the IDs installed before room replay.
        asset = createWorkbookImageAsset("xlsx-background-image-" + (resources.size + 1), raster.bytes());
        resources.set(relation.path, asset);
        paths.set(asset.id, relation.path);
      }
      managed.add(id);
      return asset.id;
    }
  };
}
