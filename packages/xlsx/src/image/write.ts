import { workbookImagePresentation, type WorkbookImageCell, type WorkbookRasterAsset, type WorkbookSnapshot } from "@quirekit/workbook";
import { editPartRelationships, relationshipsPath } from "../opc/relationships";
import { children, contentTypeNs, parsePart, relationshipNs, rootOf, writePart } from "../opc/xml";
import type { XlsxPackage } from "../package/types";
import { xlsxImageRoles } from "./native";
import { xlsxImageMetadata, xlsxImageRelations, xlsxImageStructures, xlsxImageValues } from "./parts";
import { retainedXlsxRelationshipTargets } from "./relationships";
import type { XlsxCellImageValue } from "./types";

/** @param source - Workbook and any fully owned original image graph. @param parts - Staged archive.
 * @param snapshot - Final worksheet placements and local resources.
 * @returns Lookup for the native one-based vm attribute of each authored image value. */
export function writeWorkbookCellImages(source: XlsxPackage, parts: Record<string, Uint8Array>, snapshot: WorkbookSnapshot):
  ((input: WorkbookImageCell) => number) | undefined {
  if (!source.imageGraph
    && !snapshot.sheets.some(sheet => sheet.cells.some(({ input }) => input.kind === "image"))) return;
  const values: XlsxCellImageValue[] = [];
  const valueIndices = new Map<string, number>();
  const mediaIndices = new Map<string, number>();
  const chosenAssets: WorkbookRasterAsset[] = [];
  const assets = new Map(snapshot.imageAssets?.map(asset => [asset.id, asset]));

  // Commit one native media part per resource. Alternate text belongs to the value, so several values may share a file.
  for (const sheet of snapshot.sheets) for (const { input } of sheet.cells) {
    if (input.kind !== "image") continue;
    const key = imageValueKey(input);
    if (valueIndices.has(key)) continue;
    let index = mediaIndices.get(input.assetId);
    if (index === undefined) {
      const asset = assets.get(input.assetId);
      if (!asset) throw new Error("工作簿格内图片的原始资源缺失。");
      index = chosenAssets.length;
      mediaIndices.set(input.assetId, index);
      chosenAssets.push(asset);
    }
    values.push({ media: index, ...(input.alt && { alt: input.alt }) });
    valueIndices.set(key, values.length);
  }

  const manifestPath = "[Content_Types].xml";
  const manifest = parsePart(parts[manifestPath], manifestPath);
  const types = rootOf(manifest, contentTypeNs, "Types");
  const overrides = new Map(children(types, "Override").map(node => [node.getAttribute("PartName"), node]));
  const workbook = editPartRelationships(parts, source.workbookPath);
  const preserved = source.imageGraph?.roles.find(role => role.type === xlsxImageRoles.types);

  /** @param path - Previously owned part leaving the package. */
  function remove(path: string): void {
    delete parts[path];
    const override = overrides.get("/" + path);
    if (override) { types.removeChild(override); overrides.delete("/" + path); }
  }

  if (source.imageGraph) {
    const { relationPath, roles, media } = source.imageGraph;
    for (const role of roles) {
      if (values.length && role === preserved) continue;
      workbook.remove(role.id);
      if (role.path) remove(role.path);
    }
    delete parts[relationshipsPath(relationPath)];
    workbook.write();
    const targets = retainedXlsxRelationshipTargets(parts);
    if (targets) for (const path of media) { if (!targets.has(path)) remove(path); }
  }
  if (!values.length) {
    parts[manifestPath] = writePart(manifest);
    return;
  }

  const base = source.workbookPath.slice(0, source.workbookPath.lastIndexOf("/") + 1);
  const reserved = new Set([...Object.keys(parts), ...[...overrides.keys()].map(key => key?.slice(1) ?? "")].map(path => path.toLowerCase()));

  /** @param basename - Desired relative directory and name without extension. @param extension - Native suffix.
   * @param type - MIME for this OPC part. @returns Unused, declared path relative to the workbook. */
  function allocate(basename: string, extension: string, type: string): string {
    let relative = basename + "." + extension;
    for (let suffix = 1; reserved.has((base + relative).toLowerCase()) || reserved.has(relationshipsPath(base + relative).toLowerCase()); suffix++) {
      relative = basename + suffix + "." + extension;
    }
    reserved.add((base + relative).toLowerCase());
    const override = manifest.createElementNS(contentTypeNs, "Override");
    override.setAttribute("PartName", "/" + base + relative);
    override.setAttribute("ContentType", type);
    types.appendChild(override);
    return relative;
  }

  /** @param key - Image graph relationship role. @param name - Proposed XLSX part name. @param mime - Native content type.
   * @returns Full staged archive path. */
  function register(key: keyof typeof xlsxImageRoles, name: string, mime: string): string {
    const target = allocate(name, "xml", mime);
    workbook.add(xlsxImageRoles[key], target);
    return base + target;
  }

  const metadata = register("metadata", "metadata", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheetMetadata+xml");
  const structure = register("structures", "richData/rdrichvaluestructure", "application/vnd.ms-excel.rdRichValueStructure+xml");
  const data = register("values", "richData/rdrichvalue", "application/vnd.ms-excel.rdRichValue+xml");
  const relation = register("relations", "richData/richValueRel", "application/vnd.ms-excel.richvaluerel+xml");
  const media = editPartRelationships(parts, relation);
  const ids = chosenAssets.map((asset, index) => {
    const path = allocate("media/cellImage" + (index + 1), asset.mimeType === "image/png" ? "png" : "jpeg", asset.mimeType);
    parts[base + path] = workbookImagePresentation(asset).bytes();
    return media.add(relationshipNs + "/image", "../" + path);
  });
  parts[metadata] = xlsxImageMetadata(values.length);
  parts[structure] = xlsxImageStructures();
  parts[data] = xlsxImageValues(values);
  parts[relation] = xlsxImageRelations(ids);
  media.write();
  workbook.write();
  parts[manifestPath] = writePart(manifest);
  return input => valueIndices.get(imageValueKey(input))!;
}

/** @param input - Authored image and alt text. @returns Native value identity within the resource graph. */
function imageValueKey({ assetId, alt }: WorkbookImageCell): string { return JSON.stringify([assetId, alt ?? ""]); }
