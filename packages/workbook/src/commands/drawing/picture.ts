import { Type } from "typebox";
import { v4 as uuidv4 } from "uuid";
import { workbookImageAltLimit, workbookImageIdPattern } from "../../presentation/image/asset";
import { workbookCellAttachmentsSchema } from "../cell/schema";
import { defineWorkbookCommand } from "../definition";
import { resolveWorkbookDrawingPosition, workbookDrawingPositionForRange, workbookDrawingPositionSchema, workbookDrawingRotationSchema } from "./schema";

const id = Type.String({ description: "Picture ID from the workbook directory." });
const name = Type.String({ maxLength: workbookImageAltLimit });
const assetId = Type.String({ pattern: workbookImageIdPattern, description: "An existing workbook raster resource ID." });
const settings = { position: Type.Optional(workbookDrawingPositionSchema), rotation: workbookDrawingRotationSchema, alt: Type.Optional(name), name: Type.Optional(name) };
const data = { target: "range", category: "Pictures" } as const;

/** Local file insertion and model-safe reuse of an existing raster reference. */
export const workbookPictureCommands = {
  createFloatingPicture: defineWorkbookCommand({
    ...data,
    description: "Place a registered image above worksheet cells. Use assetId from a picture or image cell read. The target range is the picture footprint unless position supplies exact from and to corners. Add local image bytes through the workbook file picker.",
    params: Type.Object({ ...settings, assetId, id: Type.Optional(id), imageAssets: workbookCellAttachmentsSchema.imageAssets },
      { additionalProperties: false }),
    run({ target, editPicture, includeImageAssets }, options) {
      const { id, position, imageAssets, name = "Picture", alt, assetId, rotation } = options;
      if (imageAssets) includeImageAssets(imageAssets);
      const anchor = position ? resolveWorkbookDrawingPosition(target.sheetId, position) : workbookDrawingPositionForRange(target);
      editPicture({ kind: "create", value: { id: id ?? uuidv4(), assetId, name, alt, anchor, rotation } });
    }
  }),
  updateFloatingPicture: defineWorkbookCommand({
    ...data,
    description: "Move, resize, rotate or rename a floating picture. Read pictures in the workbook directory. Use the current picture target and ID. Supply position.from.cell and position.to.cell in A1 notation. The to corner is exclusive at zero offset. Omitted options retain the existing picture and media.",
    params: Type.Object({ id, ...settings, assetId: Type.Optional(assetId) }, { additionalProperties: false }),
    run({ target, editPicture }, { id, position, ...patch }) {
      editPicture({ kind: "update", id, patch: { ...patch, ...(position && { anchor: resolveWorkbookDrawingPosition(target.sheetId, position) }) } });
    }
  }),
  deleteFloatingPicture: defineWorkbookCommand({
    ...data,
    description: "Remove the floating picture identified by the directory ID on the target worksheet, preserving the cells beneath it.",
    params: Type.Object({ id }, { additionalProperties: false }),
    run({ editPicture }, { id }) { editPicture({ kind: "delete", id }); }
  })
};
