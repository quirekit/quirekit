import { workbookImagePresentation, type WorkbookSnapshot } from "@quirekit/workbook";
import { retainedXlsxRelationshipTargets } from "../../image/relationships";
import { editPartRelationships } from "../../opc/relationships";
import { child, children, contentTypeNs, parsePart, relationshipNs, rootOf, spreadNs, writePart } from "../../opc/xml";
import type { XlsxPackage } from "../../package/types";

const manifestPath = "[Content_Types].xml";
const imageRelationship = relationshipNs + "/image";
const afterPicture = new Set(["oleObjects", "controls", "webPublishItems", "tableParts", "extLst"]);

/** @param source - Original worksheet and media ownership. @param parts - Archive being written.
 * @param paths - Final sheet paths. @param snapshot - Committed views and resources. */
export function writeWorkbookBackgrounds(source: XlsxPackage, parts: Record<string, Uint8Array>,
  paths: ReadonlyMap<string, string>, snapshot: WorkbookSnapshot): void {
  const priorPaths = source.backgroundPaths;
  if (!priorPaths?.size && !snapshot.sheets.some(sheet => sheet.view?.backgroundAssetId)) return;
  const originals = new Map(source.baseline?.sheets.map(sheet => [sheet.id, sheet.view?.backgroundAssetId]));
  const originalAssets = new Map(source.baseline?.imageAssets?.map(asset => [asset.id, asset]));
  const assets = new Map(snapshot.imageAssets?.map(asset => [asset.id, asset]));
  const media = new Map<string, string>();
  for (const [id, path] of priorPaths ?? []) {
    const before = originalAssets.get(id), after = assets.get(id);
    if (parts[path] && before && after && before.data === after.data && before.mimeType === after.mimeType) media.set(id, path);
  }
  const changed = snapshot.sheets.filter(({ id, view }) => {
    const before = originals.get(id), after = view?.backgroundAssetId;
    return before !== after || Boolean(after && !media.has(after));
  });
  const removedSheet = [...originals].some(([id, asset]) => asset && !paths.has(id));
  if (!changed.length && !removedSheet) return;

  const manifest = parsePart(parts[manifestPath], manifestPath);
  const types = rootOf(manifest, contentTypeNs, "Types");
  const overrides = new Map(children(types, "Override").map(node => [node.getAttribute("PartName"), node]));
  const reserved = new Set([...Object.keys(parts), ...Array.from(overrides.keys(), path => path?.slice(1) ?? "")].map(path => path.toLowerCase()));
  const directory = source.workbookPath.slice(0, source.workbookPath.lastIndexOf("/") + 1);
  let serial = 1;

  /** @param id - Referenced workbook raster. @returns Internal native raster URI, shared across affected worksheets. */
  function place(id: string): string {
    const saved = media.get(id);
    if (saved) return saved;
    const asset = assets.get(id);
    if (!asset) throw new Error("工作表背景缺少对应的图片资源。");
    const extension = asset.mimeType === "image/png" ? "png" : "jpeg";
    let path: string;
    do { path = `${directory}media/worksheetBackground${serial++}.${extension}`; }
    while (reserved.has(path.toLowerCase()));
    reserved.add(path.toLowerCase());
    parts[path] = workbookImagePresentation(asset).bytes();
    const override = manifest.createElementNS(contentTypeNs, "Override");
    override.setAttribute("PartName", "/" + path);
    override.setAttribute("ContentType", asset.mimeType);
    types.appendChild(override);
    media.set(id, path);
    return path;
  }

  for (const sheet of changed) {
    const path = paths.get(sheet.id)!;
    const document = parsePart(parts[path], path);
    const worksheet = rootOf(document, spreadNs, "worksheet");
    const picture = child(worksheet, "picture");
    const relationships = editPartRelationships(parts, path);
    if (picture) {
      const id = picture.getAttributeNS(relationshipNs, "id");
      worksheet.removeChild(picture);
      // An existing consumer may share the relationship ID. Remove only the workbook background's reference.
      if (id && !Array.from(worksheet.getElementsByTagName("*")).some(element =>
        Array.from(element.attributes).some(attr => attr.namespaceURI === relationshipNs && attr.value === id))) {
        relationships.remove(id);
      }
    }
    const assetId = sheet.view?.backgroundAssetId;
    if (assetId) {
      const element = document.createElementNS(spreadNs, "picture");
      const target = "/" + place(assetId).split("/").map(segment => encodeURIComponent(segment)).join("/");
      element.setAttributeNS(relationshipNs, "r:id", relationships.add(imageRelationship, target));
      const next = children(worksheet).find(node => node.namespaceURI === spreadNs && afterPicture.has(node.localName!));
      worksheet.insertBefore(element, next ?? null);
    }
    relationships.write();
    parts[path] = writePart(document);
  }

  // Media can be shared by sheets and other XLSX features. Collect only parts whose last relation disappeared.
  if (priorPaths?.size) {
    const targets = retainedXlsxRelationshipTargets(parts);
    if (targets) for (const path of priorPaths.values()) if (!targets.has(path)) {
      delete parts[path];
      const override = overrides.get("/" + path);
      if (override) types.removeChild(override);
    }
  }
  parts[manifestPath] = writePart(manifest);
}
