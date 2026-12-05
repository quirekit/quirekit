import { Type, type Static } from "typebox";
import { v4 as uuidv4 } from "uuid";
import type { WorkbookDiagramKind } from "../../presentation/drawing/types";
import { workbookImageAltLimit, workbookImageBase64Limit, workbookImageIdPattern } from "../../presentation/image/asset";
import { workbookCellAttachmentsSchema } from "../cell/schema";
import { defineWorkbookCommand } from "../definition";
import type { WorkbookCommandContext } from "../types";
import { resolveWorkbookDrawingPosition, workbookDrawingPositionForRange, workbookDrawingPositionSchema, workbookDrawingRotationSchema } from "./schema";

const id = Type.String({ description: "Picture ID from the workbook directory." });
const name = Type.String({ maxLength: workbookImageAltLimit });
const assetId = Type.String({ pattern: workbookImageIdPattern, description: "An existing workbook raster resource ID." });
const settings = { position: Type.Optional(workbookDrawingPositionSchema), rotation: workbookDrawingRotationSchema, alt: Type.Optional(name), name: Type.Optional(name),
  resizeWithCells: Type.Optional(Type.Boolean({ description: "False keeps the picture's width and height fixed while moving with its anchor cell. True lets both corners follow the cells. To change only this setting, omit position." })) };
const data = { target: "range", category: "Pictures" } as const;
const placement = Type.Object({ id, name, position: Type.Optional(workbookDrawingPositionSchema),
  preview: Type.Object({ id: assetId, mimeType: Type.Literal("image/png"), data: Type.String({ minLength: 4, maxLength: workbookImageBase64Limit }) },
    { additionalProperties: false }) });
const source = Type.String({ maxLength: 4_000_000 });
const diagramSave = { ...data, hostOnly: true,
  description: "Save editable diagram source and its matching PNG as one drawing edit. Position creates a new drawing and omission updates the existing drawing." } as const;

/** @param context - Workbook draft accepting picture and media changes. @param options - PNG and placement.
 * @param kind - Shared editor's source type. @param document - Canonical diagram JSON. */
function saveDiagram({ target, editPicture, includeImageAssets }: WorkbookCommandContext,
  { id, name, position, preview }: Static<typeof placement>, kind: WorkbookDiagramKind, document: string): void {
  includeImageAssets([preview]);
  const content = { assetId: preview.id, name, alt: name, [kind]: document };
  if (position) {
    editPicture({ kind: "create", value: { id, anchor: resolveWorkbookDrawingPosition(target.sheetId, position), ...content } });
  } else {
    editPicture({ kind: "update", id, patch: content });
  }
}

/** Local file insertion and model-safe reuse of an existing raster reference. */
export const workbookPictureCommands = {
  saveFloatingFlowchart: defineWorkbookCommand({
    ...diagramSave,
    params: Type.Object({ ...placement.properties, flowchart: source }, { additionalProperties: false }),
    /** @param context - Current workbook draft. @param options - Existing Flow Editor host request. */
    run(context, options) { saveDiagram(context, options, "flowchart", options.flowchart); }
  }),
  saveFloatingDiagram: defineWorkbookCommand({
    ...diagramSave,
    params: Type.Object({ ...placement.properties, kind: Type.Union([Type.Literal("flowchart"), Type.Literal("mindMap")]), source }, { additionalProperties: false }),
    /** @param context - Current workbook draft. @param options - Source, preview and placement from the shared editor. */
    run(context, options) { saveDiagram(context, options, options.kind, options.source); }
  }),
  createFloatingPicture: defineWorkbookCommand({
    ...data,
    description: "Place a registered image above worksheet cells. Use assetId from a picture or image cell read. The target range is the picture footprint unless position supplies exact from and to corners. Add local image bytes through the workbook file picker.",
    params: Type.Object({ ...settings, assetId, id: Type.Optional(id), imageAssets: workbookCellAttachmentsSchema.imageAssets },
      { additionalProperties: false }),
    /** @param context - Worksheet draft and media authority. @param options - Picture source and placement. */
    run({ target, editPicture, includeImageAssets }, options) {
      const { id, position, imageAssets, name = "Picture", alt, assetId, rotation, resizeWithCells } = options;
      if (imageAssets) includeImageAssets(imageAssets);
      const anchor = position ? resolveWorkbookDrawingPosition(target.sheetId, position) : workbookDrawingPositionForRange(target);
      editPicture({ kind: "create", value: { id: id ?? uuidv4(), assetId, name, alt, anchor, rotation, resizeWithCells } });
    }
  }),
  updateFloatingPicture: defineWorkbookCommand({
    ...data,
    description: "Move, resize, rotate or rename a floating picture. Read pictures in the workbook directory. Use the current picture target and ID. Supply position.from.cell and position.to.cell in A1 notation. The to corner is exclusive at zero offset. Omitted options retain the existing picture and media.",
    params: Type.Object({ id, ...settings, assetId: Type.Optional(assetId) }, { additionalProperties: false }),
    /** @param context - Target worksheet draft. @param options - Picture identity and requested changes. */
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
