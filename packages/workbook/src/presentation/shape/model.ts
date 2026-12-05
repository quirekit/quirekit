import { drawingPresetNames, isDrawingPreset, isOpenDrawingPreset, readDrawingAdjustments } from "@quirekit/drawing-geometry";
import { validate as validateUuid } from "uuid";
import { WorkbookError } from "../../model/error";
import { assertWorkbookDrawingOrder, copyWorkbookDrawingAnchor, copyWorkbookDrawingRotation } from "../drawing/anchor";
import { copyWorkbookDrawingGroupPath } from "../drawing/group/path";
import { workbookImageAltLimit } from "../image/asset";
import { copyWorkbookShapeConnector, isWorkbookConnectorPreset } from "./connector";
import type { WorkbookFloatingShape, WorkbookShapeAction, WorkbookShapePreset, WorkbookShapeStyle } from "./types";

/** Presets available to worksheet drawings and the command catalog. */
export const workbookShapePresets = Object.freeze(["textBox", ...drawingPresetNames] as const);
/** Maximum editable shapes in a workbook. */
export const maximumWorkbookShapes = 256;
/** Maximum text length of one floating shape, in UTF-16 code units. */
export const workbookShapeTextLimit = 4096;
const rgb = /^#[0-9a-f]{6}$/iu;

/** @param preset - Shape type being inserted. @returns The standard default look for a new object. */
export function defaultWorkbookShapeStyle(preset: WorkbookShapePreset): WorkbookShapeStyle {
  const textBox = preset === "textBox";
  const line = !textBox && isOpenDrawingPreset(preset);
  return Object.freeze({ fill: textBox || line ? null : "#DCECE7", stroke: textBox ? null : "#087F66",
    strokeWidth: 1.5, color: "#172B27", size: 11, horizontal: textBox ? "left" : "center", vertical: textBox ? "top" : "center" });
}

/** @param input - Portable or staged shape. @returns A validated immutable definition. */
export function copyWorkbookFloatingShape(input: WorkbookFloatingShape): WorkbookFloatingShape {
  const { id, anchor, order, name, alt, preset, text, style, adjustments } = input;
  if (!validateUuid(id) || order === undefined || preset !== "textBox" && !isDrawingPreset(preset) || typeof name !== "string" || name.length > workbookImageAltLimit
    || alt !== undefined && (typeof alt !== "string" || alt.length > workbookImageAltLimit) || typeof text !== "string"
    || text.length > workbookShapeTextLimit || /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/u.test(text)) {
    throw new WorkbookError("invalid-input", "A floating shape requires a known preset, a valid identity and plain worksheet text.");
  }
  assertWorkbookDrawingOrder(order);
  const guides = adjustments === undefined ? undefined : readDrawingAdjustments(preset === "textBox" ? "rect" : preset, adjustments);
  if (adjustments !== undefined && (!guides || Object.values(guides).some(value => !Number.isInteger(value)))) {
    throw new WorkbookError("invalid-input", "Use integer constants for supported shape adjustments.");
  }
  const connector = input.connector === undefined ? undefined : copyWorkbookShapeConnector(input.connector);
  if (connector && (!isWorkbookConnectorPreset(preset) || text || style?.fill !== null)) {
    throw new WorkbookError("invalid-input", "Connectors use a line preset, an outline, and no fill or text.");
  }
  const rotation = copyWorkbookDrawingRotation(input.rotation);
  if (rotation && (connector?.startConnection || connector?.endConnection)) {
    throw new WorkbookError("invalid-input", "Move the endpoints of an attached connector instead of rotating its frame.");
  }
  const appearance = connector ? { ...defaultWorkbookShapeStyle(preset), stroke: style.stroke, strokeWidth: style.strokeWidth } : style;
  const bounds = copyWorkbookDrawingAnchor(anchor, connector !== undefined, Boolean(connector?.startConnection || connector?.endConnection));
  const groupPath = copyWorkbookDrawingGroupPath(input.groupPath);
  return Object.freeze({ id: id.toLowerCase(), anchor: bounds, order, name, ...(alt && { alt }), preset,
    ...(rotation && { rotation }), ...(connector && { connector }), ...(groupPath && { groupPath }),
    text: text.replace(/\r\n?/gu, "\n"), style: copyShapeStyle(appearance), ...(guides && Object.keys(guides).length && { adjustments: Object.freeze(guides) }) });
}

/** @param style - Proposed appearance. @returns Canonical solid and text properties. */
function copyShapeStyle(style: WorkbookShapeStyle): WorkbookShapeStyle {
  if (!style || style.fill !== null && !rgb.test(style.fill) || style.stroke !== null && !rgb.test(style.stroke) || !rgb.test(style.color)
    || !Number.isFinite(style.strokeWidth) || style.strokeWidth < 0 || style.strokeWidth > 64
    || !Number.isFinite(style.size) || style.size < 1 || style.size > 400
    || !["left", "center", "right"].includes(style.horizontal) || !["top", "center", "bottom"].includes(style.vertical)
    || style.font !== undefined && (typeof style.font !== "string" || !style.font.trim() || style.font.length > 128 || /[\u0000-\u001F\uFFFE\uFFFF]/u.test(style.font))
    || [style.bold, style.italic].some(value => value !== undefined && typeof value !== "boolean")) {
    throw new WorkbookError("invalid-input", "Use supported solid colors, outline width and valid text formatting.");
  }
  const { fill, stroke, strokeWidth, color, size, font, bold, italic, horizontal, vertical } = style;
  return Object.freeze({ fill: fill?.toUpperCase() ?? null, stroke: stroke?.toUpperCase() ?? null,
    strokeWidth: Math.round(strokeWidth * 9525) / 9525, color: color.toUpperCase(), size: Math.round(size * 100) / 100,
    ...(font && { font: font.trim() }), ...(bold && { bold: true }), ...(italic && { italic: true }), horizontal, vertical });
}

/** @param before - Shape at the current draft revision. @param patch - Requested property changes.
 * @returns Merged input for canonical shape validation. */
export function mergeWorkbookShape(before: WorkbookFloatingShape, patch: Extract<WorkbookShapeAction, { kind: "update" }>["patch"]): WorkbookFloatingShape {
  const { connector, ...rest } = patch;
  return { ...before, ...rest, style: { ...before.style, ...patch.style },
    ...(connector && { connector: copyWorkbookShapeConnector({ ...before.connector, ...connector }) }),
    adjustments: patch.adjustments ?? (patch.preset !== undefined && patch.preset !== before.preset ? undefined : before.adjustments)
  };
}
