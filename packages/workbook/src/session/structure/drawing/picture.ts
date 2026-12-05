import { WorkbookError } from "../../../model/error";
import { relocateWorkbookDrawingAnchor, workbookDrawingAnchorRange } from "../../../presentation/drawing/anchor";
import { createWorkbookDrawingProjection } from "../../../presentation/drawing/layout";
import { copyWorkbookFloatingPicture, maximumWorkbookPictures, mergeWorkbookFloatingPicture,
  workbookFixedPictureAnchor } from "../../../presentation/drawing/picture";
import type { WorkbookDrawingProjection, WorkbookFloatingPicture, WorkbookPictureAction } from "../../../presentation/drawing/types";
import type { WorkbookWorksheetDimensions } from "../../../presentation/dimensions/types";
import type { WorkbookDrawingAnchor, WorkbookSheetAppearance } from "../../../presentation/types";
import type { WorkbookRange } from "../../../model/types";
import type { WorkbookDraftSource } from "../../types";
import { createWorkbookDrawingDraft } from "./store";

/** @param source - Current picture and permission authority. @param checkSheet - Worksheet existence check.
 * @param scopes - Areas included in the resulting transaction. @param nextOrder - Paint order allocator.
 * @param originals - Committed pictures. @param appearance - Current imported layout in the draft.
 * @param dimensions - Authored row and column overrides. @returns Picture planner and placement conversion. */
export function createWorkbookPictureDraft(source: Pick<WorkbookDraftSource, "authorize" | "hasDrawingId" | "drawingDigitWidth">, checkSheet: (id: string) => string,
  scopes: WorkbookRange[], nextOrder: () => number, originals: readonly WorkbookFloatingPicture[],
  appearance: (id: string) => WorkbookSheetAppearance | undefined, dimensions: (id: string) => WorkbookWorksheetDimensions) {
  const layouts = new Map<string, { appearance: WorkbookSheetAppearance | undefined; dimensions: WorkbookWorksheetDimensions; projection: WorkbookDrawingProjection }>();
  const digitWidth = source.drawingDigitWidth;

  /** @param sheetId - Worksheet whose current metrics are needed. @returns Shared geometry for this draft's current layout. */
  function projection(sheetId: string): WorkbookDrawingProjection {
    const baseline = appearance(sheetId), sizes = dimensions(sheetId), cached = layouts.get(sheetId);
    if (cached?.appearance === baseline && cached?.dimensions === sizes) return cached.projection;
    const projection = createWorkbookDrawingProjection(baseline, sizes,
      digitWidth !== undefined && Number.isInteger(digitWidth) && digitWidth >= 1 && digitWidth <= 256 ? digitWidth : undefined);
    layouts.set(sheetId, { appearance: baseline, dimensions: sizes, projection });
    return projection;
  }

  /** @param anchor - Fixed picture position in worksheet pixels. @returns Current leading and trailing occupied markers. */
  function covered(anchor: WorkbookDrawingAnchor): WorkbookDrawingAnchor {
    const layout = projection(anchor.sheetId);
    const { x, y, width, height } = layout.bounds(anchor);
    return { sheetId: anchor.sheetId, from: layout.marker({ x, y }), to: layout.marker({ x: x + width, y: y + height }) };
  }

  /** @param picture - A picture entering a cell-sized frame or a native group. @returns Equivalent placement in the current layout. */
  function cellAnchor(picture: WorkbookFloatingPicture): WorkbookDrawingAnchor {
    const { anchor } = picture;
    if (picture.resizeWithCells !== false) return anchor;
    const result = { ...anchor, to: covered(anchor).to };
    const layout = projection(anchor.sheetId);
    const original = layout.bounds(anchor), fitted = layout.bounds(result);
    if (Math.abs(original.width - fitted.width) > 1 / 9525 || Math.abs(original.height - fitted.height) > 1 / 9525) {
      throw new WorkbookError("invalid-input", "请先把图片移入工作表再调整定位方式。");
    }
    return result;
  }

  const draft = createWorkbookDrawingDraft<WorkbookFloatingPicture, Extract<WorkbookPictureAction, { kind: "update" }>["patch"]>(
    source, checkSheet, scopes, nextOrder, originals, {
      name: "picture", limit: maximumWorkbookPictures, copy: copyWorkbookFloatingPicture, merge: mergeWorkbookFloatingPicture,
      /** @param picture - Picture in the current draft. @returns Its actual occupied cells. */
      footprint(picture) {
        if (picture.resizeWithCells !== false) return;
        const { anchor } = picture;
        const range = workbookDrawingAnchorRange(covered(anchor));
        return { ...range, startRow: Math.min(range.startRow, anchor.from.row), startColumn: Math.min(range.startColumn, anchor.from.column) };
      },
      /** @param picture - Existing worksheet position. @param edit - Axis change. @returns Updated picture position. */
      relocate({ anchor, resizeWithCells }, edit) {
        const moved = relocateWorkbookDrawingAnchor(anchor, edit);
        return moved !== anchor && resizeWithCells === false ? workbookFixedPictureAnchor(moved, {
          width: anchor.to.x - anchor.from.x, height: anchor.to.y - anchor.from.y
        }) : moved;
      }
    });

  return { ...draft, cellAnchor,
    /** @returns Current picture count, including unpublished changes. */
    get size() { return draft.size; },
    /** @param sheetId - Worksheet owner. @param action - Picture command with optional placement change. */
    edit(sheetId: string, action: WorkbookPictureAction): void {
      if (action.kind === "delete") { draft.edit(sheetId, action); return; }
      const before = action.kind === "update" ? draft.get(action.id.toLowerCase()) : undefined;
      draft.edit(sheetId, action, picture => {
        const { anchor, resizeWithCells } = picture;
        if (resizeWithCells === false && (anchor.from.row !== anchor.to.row || anchor.from.column !== anchor.to.column)) {
          return { ...picture, anchor: workbookFixedPictureAnchor(anchor, projection(sheetId).bounds(anchor)) };
        }
        if (before?.resizeWithCells === false && resizeWithCells === true && anchor === before.anchor) {
          return { ...picture, anchor: cellAnchor(before) };
        }
        return picture;
      });
    }
  };
}
