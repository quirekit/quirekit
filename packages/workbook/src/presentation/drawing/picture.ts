import { validate as validateUuid } from "uuid";
import { WorkbookError } from "../../model/error";
import { copyWorkbookImageCell, workbookImageAltLimit } from "../image/asset";
import { assertWorkbookDrawingOrder, copyWorkbookDrawingAnchor, copyWorkbookDrawingRotation } from "./anchor";
import { copyWorkbookDiagramSource, workbookPictureDiagramKind } from "./diagram";
import { copyWorkbookDrawingGroupPath } from "./group/path";
import type { WorkbookDrawingAnchor } from "../types";
import type { WorkbookFloatingPicture, WorkbookPictureAction } from "./types";

/** Maximum number of floating pictures in one editable workbook. */
export const maximumWorkbookPictures = 256;

/** @param anchor - Picture origin in worksheet coordinates. @param size - Fixed unrotated dimensions in CSS pixels.
 * @returns Two offsets relative to the same cell so both corners follow the same origin. */
export function workbookFixedPictureAnchor({ sheetId, from }: Pick<WorkbookDrawingAnchor, "sheetId" | "from">,
  { width, height }: { readonly width: number; readonly height: number }): WorkbookDrawingAnchor {
  return { sheetId, from, to: { ...from, x: from.x + width, y: from.y + height } };
}

/** @param picture - Proposed native picture. @returns Validated immutable model detached from its caller. */
export function copyWorkbookFloatingPicture(picture: WorkbookFloatingPicture): WorkbookFloatingPicture {
  const { id, assetId, anchor, order, name, alt, crop, flipHorizontal, flipVertical, resizeWithCells } = picture;
  copyWorkbookImageCell({ kind: "image", assetId, alt });
  if (!validateUuid(id) || order === undefined || typeof name !== "string" || name.length > workbookImageAltLimit
    || flipHorizontal !== undefined && typeof flipHorizontal !== "boolean"
    || flipVertical !== undefined && typeof flipVertical !== "boolean") {
    throw new WorkbookError("invalid-input", "Floating pictures require a valid identity, name and transform.");
  }
  assertWorkbookDrawingOrder(order);
  const margins = crop && {
    left: crop.left, top: crop.top, right: crop.right, bottom: crop.bottom
  };
  if (margins && (Object.values(margins).some(offset => !Number.isFinite(offset) || offset < 0 || offset > 1)
    || margins.left + margins.right >= 1 || margins.top + margins.bottom >= 1)) {
    throw new WorkbookError("invalid-input", "The picture crop must leave an area inside the source image.");
  }
  if (margins) {
    for (const side of ["left", "top", "right", "bottom"] as const) margins[side] = Math.round(margins[side] * 100000) / 100000;
    if (margins.left + margins.right >= 1 || margins.top + margins.bottom >= 1) {
      throw new WorkbookError("invalid-input", "The picture crop is too small to save.");
    }
  }
  const rotation = copyWorkbookDrawingRotation(picture.rotation);
  const diagram = workbookPictureDiagramKind(picture);
  const groupPath = copyWorkbookDrawingGroupPath(picture.groupPath);
  if (resizeWithCells !== undefined && typeof resizeWithCells !== "boolean"
    || resizeWithCells === false && (groupPath || anchor.from.row !== anchor.to.row || anchor.from.column !== anchor.to.column)) {
    throw new WorkbookError("invalid-input", "A fixed-size picture must be anchored to a single cell outside a drawing group.");
  }
  return Object.freeze({ id: id.toLowerCase(), assetId, name, anchor: copyWorkbookDrawingAnchor(anchor), order, ...(alt && { alt }),
    ...(resizeWithCells === false && { resizeWithCells }),
    ...(groupPath && { groupPath }),
    ...(diagram && { [diagram]: copyWorkbookDiagramSource(diagram, picture[diagram]!) }),
    ...(rotation && { rotation }),
    ...(margins && Object.values(margins).some(Boolean) && { crop: Object.freeze(margins) }),
    ...(flipHorizontal && { flipHorizontal: true }), ...(flipVertical && { flipVertical: true }) });
}

/** @param before - Prior picture. @param patch - Requested geometry, media or diagram change.
 * @returns Picture candidate with its editable source bound to the matching preview. */
export function mergeWorkbookFloatingPicture(before: WorkbookFloatingPicture,
  patch: Extract<WorkbookPictureAction, { kind: "update" }>["patch"]): WorkbookFloatingPicture {
  const retainsPreview = patch.assetId === undefined || patch.assetId === before.assetId;
  return { ...before, ...(!retainsPreview && { flowchart: undefined, mindMap: undefined }), ...patch };
}

/** @param left - Prior picture. @param right - Successor picture. @returns Whether both canonical values are equal. */
export function sameWorkbookFloatingPicture(left: WorkbookFloatingPicture | null, right: WorkbookFloatingPicture | null): boolean {
  return left === right || JSON.stringify(left) === JSON.stringify(right);
}
