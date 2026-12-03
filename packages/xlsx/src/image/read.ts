import { createWorkbookImageAsset, type WorkbookCellImage, type WorkbookCellImageAsset, type WorkbookRasterAsset } from "@quirekit/workbook";
import type { PackageRelationship } from "../opc/types";
import { child, readIndex, spreadNs } from "../opc/xml";
import { readExcelCellImages } from "./excel";
import { xlsxImageRoles } from "./native";
import { createXlsxImageAssetReader } from "./raster";
import type { XlsxCellImagesImport, XlsxExcelImages } from "./types";
import { readWpsCellImages, wpsCellImageRole } from "./wps";

const wpsFormula = /^\s*(?:_xlfn\.)?DISPIMG\(\s*"([^"]+)"\s*(?:,\s*[12]\s*)?\)\s*$/iu;

/** @param parts - Parts of the retained XLSX package. @param relationships - Workbook relationships.
 * @param restrictions - Read-only diagnostics owned by the file codec. @param workbookPath - Workbook relationship owner.
 * @returns Resolver and native write authority, when the file has a known image format. */
export function createXlsxCellImageImport(parts: Readonly<Record<string, Uint8Array>>,
  relationships: ReadonlyMap<string, PackageRelationship>, restrictions: Set<string>, workbookPath: string): XlsxCellImagesImport | undefined {
  const workbookRelations = [...relationships.values()];
  const wps = workbookRelations.filter(({ type }) => type === wpsCellImageRole);
  const withRichValues = workbookRelations.some(({ type }) => type === xlsxImageRoles.relations);
  if (!wps.length && !withRichValues) return;
  const readAsset = createXlsxImageAssetReader(parts);
  const resources = new Map<WorkbookCellImageAsset, WorkbookRasterAsset>();
  let excel: XlsxExcelImages | undefined;
  let pictures: ReadonlyMap<string, WorkbookCellImage> | undefined;

  // A malformed image graph cannot take away access to the other format or to ordinary cell values.
  if (withRichValues) {
    try { excel = readExcelCellImages(parts, relationships, readAsset, workbookPath); }
    catch { restrictions.add("部分单元格图片无法读取"); }
  }
  if (wps.length) {
    try {
      if (wps.length !== 1 || !wps[0]?.path) throw new Error("无法定位 WPS 格内图片部件。");
      pictures = readWpsCellImages(parts, wps[0].path, readAsset);
    } catch { restrictions.add("部分单元格图片无法读取"); }
  }

  const graph = excel?.owned;
  return {
    graph,
    /** @param cell - Native worksheet cell. @returns Its supported image value or a retained source preview. */
    resolve(cell) {
      const id = readIndex(cell, "vm");
      const picture = id === undefined ? undefined : excel?.images[id - 1];
      if (picture) {
        const formula = child(cell, "f");
        if (!graph || formula || cell.hasAttribute("cm") || cell.getAttribute("t") !== "e" || child(cell, "v")?.textContent !== "#VALUE!") return { picture };
        let asset = resources.get(picture.asset);
        if (!asset) {
          asset = createWorkbookImageAsset("xlsx-image-" + (resources.size + 1), picture.asset.bytes());
          resources.set(picture.asset, asset);
        }
        return { picture, input: { kind: "image", assetId: asset.id, ...(picture.alt && { alt: picture.alt }) } };
      }
      if (!pictures?.size) return undefined;
      const formula = child(cell, "f");
      const type = formula?.getAttribute("t");
      if (formula?.namespaceURI !== spreadNs || !formula.textContent || (type && type !== "normal")) return undefined;
      const match = wpsFormula.exec(formula.textContent);
      const image = match?.[1] ? pictures.get(match[1]) : undefined;
      return image ? { picture: image } : undefined;
    },
    /** @returns Recorded portable media, one asset per source raster. */
    assets() { return [...resources.values()]; }
  };
}
