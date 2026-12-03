import { validate as validateUuid } from "uuid";
import { WorkbookError } from "../../model/error";
import { copyWorkbookImageCell, workbookImageAltLimit } from "../image/asset";
import { assertWorkbookDrawingOrder, copyWorkbookDrawingAnchor, copyWorkbookDrawingRotation } from "./anchor";
import type { WorkbookFloatingPicture } from "./types";

/** Maximum number of floating pictures in one editable workbook. */
export const maximumWorkbookPictures = 256;

/** @param picture - Proposed native picture. @returns Validated immutable model detached from its caller. */
export function copyWorkbookFloatingPicture(picture: WorkbookFloatingPicture): WorkbookFloatingPicture {
  const { id, assetId, anchor, order, name, alt, crop, flipHorizontal, flipVertical } = picture;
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
  return Object.freeze({ id: id.toLowerCase(), assetId, name, anchor: copyWorkbookDrawingAnchor(anchor), order, ...(alt && { alt }),
    ...(rotation && { rotation }),
    ...(margins && Object.values(margins).some(Boolean) && { crop: Object.freeze(margins) }),
    ...(flipHorizontal && { flipHorizontal: true }), ...(flipVertical && { flipVertical: true }) });
}

/** @param left - Prior picture. @param right - Successor picture. @returns Whether both canonical values are equal. */
export function sameWorkbookFloatingPicture(left: WorkbookFloatingPicture | null, right: WorkbookFloatingPicture | null): boolean {
  return left === right || JSON.stringify(left) === JSON.stringify(right);
}
