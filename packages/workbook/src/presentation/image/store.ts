import { WorkbookError } from "../../model/error";
import type { WorkbookCell, WorkbookCellChange, WorkbookSnapshot } from "../../model/types";
import type { WorkbookPictureChange } from "../drawing/types";
import type { WorkbookWorksheetViewChange } from "../view/types";
import { copyWorkbookImageAsset } from "./asset";
import { workbookPictureDiagramKind } from "../drawing/diagram";
import { workbookImageByteLimit } from "./raster";
import type { WorkbookRasterAsset } from "./types";

/** @param asset - Registered media of a diagram stored in an edit or checkpoint. */
function assertDiagramPreview(asset: WorkbookRasterAsset | undefined): void {
  if (asset?.mimeType !== "image/png") {
    throw new WorkbookError("invalid-input", "Editable diagrams require a matching PNG preview.");
  }
}

/** @param known - Lookup in the committed resource table. @param resources - Assets proposed by commands or replay.
 * @param inputs - Cells published by this patch. @param pictures - Published floating objects.
 * @param views - Published views that may reference background tiles.
 * @returns New resources used by at least one resulting image. */
export function planWorkbookImageAssets(known: (id: string) => WorkbookRasterAsset | undefined,
  resources: readonly WorkbookRasterAsset[], inputs: Iterable<WorkbookCell | null>, pictures: readonly WorkbookPictureChange[],
  views: readonly WorkbookWorksheetViewChange[]): readonly WorkbookRasterAsset[] {
  const proposed = new Map<string, WorkbookRasterAsset>();
  let total = 0;
  for (const resource of resources) {
    const item = copyWorkbookImageAsset(resource);
    const existing = proposed.get(item.id) ?? known(item.id);
    if (existing) {
      if (existing.mimeType !== item.mimeType || existing.data !== item.data) {
        throw new WorkbookError("invalid-input", "This image asset ID already identifies different media.");
      }
      continue;
    }
    total += item.data.length / 4 * 3 - (item.data.endsWith("==") ? 2 : item.data.endsWith("=") ? 1 : 0);
    if (total > workbookImageByteLimit) throw new WorkbookError("resource-limit", "The edit contains too much image media.");
    proposed.set(item.id, item);
  }

  const used = new Map<string, WorkbookRasterAsset>();
  /** @param id - Resource referenced by an edited cell or drawing. */
  function include(id: string): void {
    if (used.has(id)) return;
    const resource = proposed.get(id);
    if (resource) used.set(id, resource);
    else if (!known(id)) throw new WorkbookError("invalid-input", "The image asset is missing from this workbook and edit.");
  }
  for (const input of inputs) if (input?.kind === "image") include(input.assetId);
  for (const { after } of pictures) if (after) {
    include(after.assetId);
    if (workbookPictureDiagramKind(after)) assertDiagramPreview(proposed.get(after.assetId) ?? known(after.assetId));
  }
  for (const { after } of views) if (after.backgroundAssetId) include(after.backgroundAssetId);
  return Object.freeze([...used.values()]);
}

/** @param initial - Canonical input checkpoint. @returns Asset table shared by publication, history and snapshots. */
export function createWorkbookImageStore(initial: WorkbookSnapshot) {
  const assets = new Map<string, WorkbookRasterAsset>();
  for (const record of initial.imageAssets ?? []) {
    const resource = copyWorkbookImageAsset(record);
    if (assets.has(resource.id)) throw new WorkbookError("invalid-input", "The workbook contains a duplicate image asset ID.");
    assets.set(resource.id, resource);
  }
  referencedAssets(initial, assets);

  return {
    /** @param id - Workbook media identity. @returns The detached immutable record, including references needed by history. */
    get(id: string): WorkbookRasterAsset | undefined { return assets.get(id); },
    /** @param resources - Proposed media. @param changes - Cells whose resulting values need it.
     * @param pictures - Proposed picture changes. @param views - Proposed normal views. @returns Assets to install at commit. */
    stage(resources: readonly WorkbookRasterAsset[], changes: readonly WorkbookCellChange[],
      pictures: readonly WorkbookPictureChange[] = [], views: readonly WorkbookWorksheetViewChange[] = []): readonly WorkbookRasterAsset[] {
      if (!resources.length && !pictures.length && !views.some(({ after }) => after.backgroundAssetId)
        && !changes.some(({ after }) => after?.kind === "image")) return [];
      return planWorkbookImageAssets(id => assets.get(id), resources, changes.map(change => change.after), pictures, views);
    },
    /** @param resources - Validated assets to install along with a published patch. */
    install(resources: readonly WorkbookRasterAsset[]): void {
      for (const resource of resources) assets.set(resource.id, resource);
    },
    /** @param snapshot - Sparse committed inputs. @returns A portable checkpoint containing only media referenced by live cells and drawings. */
    checkpoint(snapshot: WorkbookSnapshot): WorkbookSnapshot {
      if (!assets.size) return snapshot;
      const imageAssets = referencedAssets(snapshot, assets);
      return imageAssets.length ? { ...snapshot, imageAssets } : snapshot;
    }
  };
}

/** @param snapshot - Inputs being made portable. @param assets - Registered media.
 * @returns Resources actually used by cells, one record per ID in worksheet order. */
function referencedAssets(snapshot: WorkbookSnapshot, assets: ReadonlyMap<string, WorkbookRasterAsset>): readonly WorkbookRasterAsset[] {
  const used = new Map<string, WorkbookRasterAsset>();
  /** @param id - Resource referenced by a live object. */
  function include(id: string): void {
    if (used.has(id)) return;
    const resource = assets.get(id);
    if (!resource) throw new WorkbookError("invalid-input", "The workbook image asset is missing from the checkpoint.");
    used.set(id, resource);
  }
  for (const sheet of snapshot.sheets) {
    for (const { input } of sheet.cells) if (input.kind === "image") include(input.assetId);
    if (sheet.view?.backgroundAssetId) include(sheet.view.backgroundAssetId);
  }
  for (const picture of snapshot.pictures ?? []) {
    include(picture.assetId);
    if (workbookPictureDiagramKind(picture)) assertDiagramPreview(assets.get(picture.assetId));
  }
  return Object.freeze([...used.values()]);
}
