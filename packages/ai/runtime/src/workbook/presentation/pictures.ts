import { workbookDrawingAnchorRange, type WorkbookFloatingPicture, type WorkbookPictureChange } from "@quirekit/workbook";
import { presentWorkbookDrawingPosition, presentWorkbookRange } from "../view";

/** @param picture - Authored object. @returns Its editable location and the reusable media ID without raster bytes. */
export function presentWorkbookPicture({ id, name, alt, assetId, anchor, order, groupPath, rotation = 0, resizeWithCells = true }: WorkbookFloatingPicture) {
  return { id, name: name.slice(0, 255), ...(alt && { alt: alt.slice(0, 1024) }), assetId, rotation, order, resizeWithCells,
    ...(groupPath && { groups: groupPath.map(group => ({ id: group.id, name: group.name.slice(0, 128) })) }),
    target: presentWorkbookRange(workbookDrawingAnchorRange(anchor)),
    position: presentWorkbookDrawingPosition(anchor) };
}

/** @param change - One reviewed object edit. @param names - Friendly current worksheet names. @returns Plain review copy. */
export function describeWorkbookPictureChange({ before, after }: WorkbookPictureChange, names: ReadonlyMap<string, string>): string {
  const picture = after ?? before!;
  const { name, target } = presentWorkbookPicture(picture);
  const location = `"${names.get(target.sheetId) ?? target.sheetId}" ${target.range}`;
  const previousAngle = before?.rotation ?? 0, nextAngle = after?.rotation ?? 0;
  const angle = after && previousAngle !== nextAngle ? ` Rotation ${previousAngle}° → ${nextAngle}°.` : "";
  const layer = before && after && before.order !== after.order ? ` Drawing order ${before.order} → ${after.order}.` : "";
  const grouping = before?.groupPath?.map(({ id }) => id).join("/") === after?.groupPath?.map(({ id }) => id).join("/") ? ""
    : after?.groupPath ? ` Group: ${after.groupPath.map(group => group.name.slice(0, 128)).join(" / ")}.` : after ? " Removed from its group." : "";
  const placement = !after || (after.resizeWithCells ?? true) === (before?.resizeWithCells ?? true) ? ""
    : after.resizeWithCells === false ? " Move with cells and keep the picture size." : " Move and resize with cells.";
  return `${!after ? "Remove" : before ? "Update" : "Insert"} floating picture "${name}" in ${location}.${angle}${layer}${grouping}${placement}`;
}
