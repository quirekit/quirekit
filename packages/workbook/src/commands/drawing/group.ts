import { Type } from "typebox";
import { workbookTransactionCommandLimit } from "../../model/range";
import { maximumWorkbookPictures } from "../../presentation/drawing/picture";
import { workbookImageAltLimit } from "../../presentation/image/asset";
import { maximumWorkbookShapes } from "../../presentation/shape/model";
import { defineWorkbookCommand } from "../definition";
import { resolveWorkbookDrawingPosition, workbookDrawingPositionSchema } from "./schema";

const identity = Type.String({ minLength: 1, description: "Group ID or drawing ID from this worksheet. A grouped member resolves to its outermost group." });

/** Commands that change the persisted hierarchy of a worksheet drawing. */
export const workbookDrawingGroupCommands = {
  groupDrawings: defineWorkbookCommand({
    target: "range", category: "Drawings",
    description: "Combine at least two distinct top-level floating pictures, shapes, connectors or drawing groups on the target worksheet. The new group keeps the members' positions, order relative to each other and connections. Existing groups become nested members.",
    params: Type.Object({
      ids: Type.Array(identity, { minItems: 2, maxItems: workbookTransactionCommandLimit }),
      name: Type.Optional(Type.String({ maxLength: workbookImageAltLimit }))
    }, { additionalProperties: false }),
    run(context, params) { context.editDrawingGroup({ kind: "group", ...params }); }
  }),
  ungroupDrawings: defineWorkbookCommand({
    target: "range", category: "Drawings",
    description: "Remove the outermost group from one or more worksheet drawing groups. Member geometry and any nested groups are kept.",
    params: Type.Object({ ids: Type.Array(identity, { minItems: 1, maxItems: workbookTransactionCommandLimit }) }, { additionalProperties: false }),
    run(context, params) { context.editDrawingGroup({ kind: "ungroup", ...params }); }
  }),
  transformDrawingGroup: defineWorkbookCommand({
    target: "range", category: "Drawings",
    description: "Rotate or proportionally scale an existing drawing group as one object, preserving nesting and connections. Use the group's ID from the drawing directory and specify rotation in relative clockwise degrees and/or a scale multiplier. Both operate around the group center. Use placements only for precise worksheet positions of all members.",
    params: Type.Union([
      Type.Object({ id: identity, rotation: Type.Optional(Type.Number({ description: "Relative clockwise degrees. Negative rotates counterclockwise." })),
        scale: Type.Optional(Type.Number({ exclusiveMinimum: 0, description: "Uniform multiplier. 1.25 enlarges by 25 percent." })) }, { additionalProperties: false }),
      Type.Object({ id: identity, placements: Type.Array(Type.Object({ id: Type.String({ minLength: 1 }), position: workbookDrawingPositionSchema,
        rotation: Type.Number(), direction: Type.Optional(Type.Object({ flipHorizontal: Type.Boolean(), flipVertical: Type.Boolean() },
          { additionalProperties: false })) }, { additionalProperties: false }),
      { minItems: 1, maxItems: maximumWorkbookPictures + maximumWorkbookShapes }) }, { additionalProperties: false })
    ]),
    /** @param context - Draft for the owning worksheet. @param params - Relative transform or complete measured placements. */
    run(context, params) {
      if ("placements" in params) context.editDrawingGroup({ kind: "place", id: params.id, placements: params.placements.map(
        ({ position, ...member }) => ({ ...member, anchor: resolveWorkbookDrawingPosition(context.target.sheetId, position) })) });
      else context.editDrawingGroup({ kind: "transform", id: params.id, rotation: params.rotation ?? 0, scale: params.scale ?? 1 });
    }
  })
};
