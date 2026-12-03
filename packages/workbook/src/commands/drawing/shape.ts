import { isDrawingPreset } from "@quirekit/drawing-geometry";
import { Type, type Static } from "typebox";
import { v4 as uuidv4 } from "uuid";
import { WorkbookError } from "../../model/error";
import { copyWorkbookShapeConnector, workbookConnectorPlacement, workbookLineEndSizes, workbookLineEndTypes } from "../../presentation/shape/connector";
import { defaultWorkbookShapeStyle, workbookShapeTextLimit } from "../../presentation/shape/model";
import type { WorkbookShapePreset } from "../../presentation/shape/types";
import { defineWorkbookCommand } from "../definition";
import { resolveWorkbookDrawingPoint, resolveWorkbookDrawingPosition, workbookDrawingPointSchema,
  workbookDrawingPositionForRange, workbookDrawingPositionSchema, workbookDrawingRotationSchema } from "./schema";

const objectId = Type.String({ description: "Shape ID from the workbook drawing directory." });
const rgb = Type.String({ pattern: "^#[0-9A-Fa-f]{6}$" });
const paint = Type.Union([rgb, Type.Null()]);
const preset = Type.String({ description: "DrawingML preset, such as rect, roundRect, ellipse, diamond, rightArrow or flowChartProcess. Use textBox for an editable text box." });
const style = Type.Object({ fill: Type.Optional(paint), stroke: Type.Optional(paint),
  strokeWidth: Type.Optional(Type.Number({ minimum: 0, maximum: 64 })), color: Type.Optional(rgb),
  font: Type.Optional(Type.String({ minLength: 1, maxLength: 128 })), size: Type.Optional(Type.Number({ minimum: 1, maximum: 400 })),
  bold: Type.Optional(Type.Boolean()), italic: Type.Optional(Type.Boolean()),
  horizontal: Type.Optional(Type.Union([Type.Literal("left"), Type.Literal("center"), Type.Literal("right")])),
  vertical: Type.Optional(Type.Union([Type.Literal("top"), Type.Literal("center"), Type.Literal("bottom")]))
}, { additionalProperties: false });
const sizeClass = Type.Union(workbookLineEndSizes.map(value => Type.Literal(value)));
const marker = Type.Union([Type.Null(), Type.Object({
  type: Type.Union(workbookLineEndTypes.map(value => Type.Literal(value))),
  width: Type.Optional(sizeClass), length: Type.Optional(sizeClass)
}, { additionalProperties: false })]);
const connection = Type.Union([Type.Null(), Type.Object({
  shapeId: Type.String({ description: "ID of a non-connector shape on the same worksheet, from document_read." }),
  site: Type.Integer({ minimum: 0, description: "Zero-based index from the target shape's connectionSites list." })
}, { additionalProperties: false })]);
const connector = Type.Object({
  startConnection: Type.Optional(connection), endConnection: Type.Optional(connection),
  headEnd: Type.Optional(marker), tailEnd: Type.Optional(marker),
  flipHorizontal: Type.Optional(Type.Boolean()), flipVertical: Type.Optional(Type.Boolean())
}, { additionalProperties: false, description: "Line marker and direction for an open connector. headEnd marks the start and tailEnd the end. Null clears a marker. Omit flags when using endpoints." });
const endpoints = Type.Object({ start: workbookDrawingPointSchema, end: workbookDrawingPointSchema },
  { additionalProperties: false, description: "Ordered visible points of an open line. Use for horizontal, vertical or reversed lines, instead of position. Resets the angle; start and end cannot coincide." });
const fields = { endpoints: Type.Optional(endpoints), connector: Type.Optional(connector), position: Type.Optional(workbookDrawingPositionSchema), rotation: workbookDrawingRotationSchema, style: Type.Optional(style),
  text: Type.Optional(Type.String({ maxLength: workbookShapeTextLimit })), name: Type.Optional(Type.String({ maxLength: 1024 })),
  alt: Type.Optional(Type.String({ maxLength: 1024 })),
  adjustments: Type.Optional(Type.Record(Type.String({ pattern: "^[A-Za-z][A-Za-z0-9]{0,31}$" }), Type.Integer()))
};
const data = { target: "range", category: "Shapes" } as const;

/** @param input - Command's proposed preset name. @returns The standard preset or text box type. */
function shapePreset(input: string): WorkbookShapePreset {
  if (input === "textBox" || isDrawingPreset(input)) return input;
  throw new WorkbookError("invalid-input", "Use textBox or a standard DrawingML shape preset such as rect or ellipse.");
}

/** @param sheetId - Worksheet owner. @param input - Positioning fields of a shape action.
 * @returns The concrete anchor and authored path direction, if supplied. */
function resolveShapePlacement(sheetId: string, { position, endpoints: ends, connector: line, rotation }: {
  position?: Static<typeof workbookDrawingPositionSchema>; endpoints?: Static<typeof endpoints>;
  connector?: Static<typeof connector>; rotation?: number
}) {
  if (!ends) return { ...(position && { anchor: resolveWorkbookDrawingPosition(sheetId, position) }), connector: line, rotation };
  if (position || rotation && rotation !== 0 || line?.flipHorizontal !== undefined || line?.flipVertical !== undefined) {
    throw new WorkbookError("invalid-input", "Provide endpoints by themselves, without a rectangle, direction flags or rotation.");
  }
  const { anchor, flipHorizontal, flipVertical } = workbookConnectorPlacement(sheetId, {
    start: resolveWorkbookDrawingPoint(sheetId, ends.start), end: resolveWorkbookDrawingPoint(sheetId, ends.end)
  });
  return { anchor, connector: { ...line, flipHorizontal, flipVertical }, rotation: 0 };
}

/** Placed shapes and text boxes share these commands across the host and assistant. */
export const workbookShapeCommands = {
  createFloatingShape: defineWorkbookCommand({ ...data,
    description: "Place a shape, editable text box, or connector. Use line, bentConnector3, or curvedConnector3 with endpoints for a connector. Set connector.tailEnd for an arrow. Attach an end with connector.startConnection or endConnection using a same-sheet shape ID and a site from its connectionSites. A binding determines the corresponding endpoint.",
    params: Type.Object({ ...fields, id: Type.Optional(objectId), preset }, { additionalProperties: false }),
    run({ target, editShape }, { preset, id, name, alt, text, style, adjustments, ...placement }) {
      const kind = shapePreset(preset);
      const { anchor, connector: line, rotation } = resolveShapePlacement(target.sheetId, placement);
      editShape({ kind: "create", value: { id: id ?? uuidv4(), preset: kind, name: name ?? (kind === "textBox" ? "Text Box" : kind),
        text: text ?? "", alt, anchor: anchor ?? workbookDrawingPositionForRange(target),
        style: { ...defaultWorkbookShapeStyle(kind), ...style }, adjustments, rotation,
        ...(line && { connector: copyWorkbookShapeConnector(line) }) } });
    }
  }),
  updateFloatingShape: defineWorkbookCommand({ ...data,
    description: "Edit a shape, text box or connector by the ID from document_read. Change text, style, preset, location, rotation, connector markers or endpoints. Omitted attachments follow their target shapes. Set connector.startConnection or endConnection to null to detach that end, optionally supplying a new endpoint.",
    params: Type.Object({ ...fields, id: objectId, preset: Type.Optional(preset) }, { additionalProperties: false }),
    run({ target, editShape }, { id, preset, style, text, name, alt, adjustments, ...placement }) {
      const { anchor, connector: line, rotation } = resolveShapePlacement(target.sheetId, placement);
      editShape({ kind: "update", id, patch: {
        ...(style && { style }), ...(text !== undefined && { text }), ...(name !== undefined && { name }), ...(alt !== undefined && { alt }),
        ...(adjustments && { adjustments }), ...(preset && { preset: shapePreset(preset) }), ...(anchor && { anchor }),
        ...(line && { connector: line }), ...(rotation !== undefined && { rotation })
      } });
    }
  }),
  deleteFloatingShape: defineWorkbookCommand({ ...data,
    description: "Delete a shape, text box or connector by ID. Its attached lines remain with free endpoints in the same positions. Worksheet cell values are preserved.",
    params: Type.Object({ id: objectId }, { additionalProperties: false }),
    run({ editShape }, { id }) { editShape({ kind: "delete", id }); }
  })
};
