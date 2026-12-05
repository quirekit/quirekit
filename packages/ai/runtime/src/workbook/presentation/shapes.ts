import { workbookConnectorEndpoints, workbookDrawingAnchorRange, workbookShapeConnectionSites, type WorkbookFloatingShape,
  type WorkbookShapeConnection, type WorkbookShapeConnector } from "@quirekit/workbook";
import { boundedText, presentWorkbookDrawingMarker, presentWorkbookDrawingPosition, presentWorkbookRange } from "../view";

/** @param shape - Authored drawing. @returns Its text, styling and verified editable target. */
export function presentWorkbookShape(shape: WorkbookFloatingShape) {
  const { id, name, preset, text, style, anchor, adjustments, connector, order, groupPath, rotation = 0 } = shape;
  const endpoints = connector && workbookConnectorEndpoints(anchor, connector);
  const sites = workbookShapeConnectionSites(shape, { rect: { x: 0, y: 0, width: 100, height: 100 }, rotation: 0 });
  return { id, name: boundedText(name, 128), preset, text, style, adjustments, rotation, order,
    ...(groupPath && { groups: groupPath.map(group => ({ id: group.id, name: boundedText(group.name, 128) })) }),
    ...(sites.length && { connectionSites: sites.map(({ index, x, y }) => ({
      site: index, unrotatedXPercent: Math.round(x * 10) / 10, unrotatedYPercent: Math.round(y * 10) / 10
    })) }),
    ...(endpoints && { connector, endpoints: {
      start: presentWorkbookDrawingMarker(endpoints.start), end: presentWorkbookDrawingMarker(endpoints.end)
    } }),
    target: presentWorkbookRange(workbookDrawingAnchorRange(anchor)), position: presentWorkbookDrawingPosition(anchor) };
}

/** @param marker - Authored endpoint marker. @returns Review description including any nondefault size. */
function describeLineEnd(marker: WorkbookShapeConnector["headEnd"]): string {
  if (!marker) return "no marker";
  const size = { sm: "small", med: "medium", lg: "large" };
  return marker.type + (marker.width === "med" && marker.length === "med" ? ""
    : ` (${size[marker.width]} width, ${size[marker.length]} length)`);
}

/** @param binding - Attached endpoint, when present. @param targets - Available drawing names.
 * @returns Human-readable attachment in the approval preview. */
function describeConnection(binding: WorkbookShapeConnection | undefined, targets: ReadonlyMap<string, string>): string {
  if (!binding) return "";
  const name = targets.get(binding.shapeId)?.trim();
  return `, attached to ${name ? `"${boundedText(name, 128)}"` : `shape ${binding.shapeId}`} at site ${binding.site}`;
}

/** @param shape - Drawing at one side of a pending edit. @param names - Worksheet names by identity. @param targets - Drawing names by identity.
 * @returns Text and formatting for the human approval view. */
export function describeWorkbookShape(shape: WorkbookFloatingShape, names: ReadonlyMap<string, string>, targets: ReadonlyMap<string, string>): string {
  const { name, target, preset, text, style, position, rotation, connector, endpoints, order, groups } = presentWorkbookShape(shape);
  const grouping = groups ? ` Group: ${groups.map(group => group.name).join(" / ")}.` : "";
  const location = `"${names.get(target.sheetId) ?? target.sheetId}" ${target.range}`;
  const outline = style.stroke ? `${style.stroke} (${Math.round(style.strokeWidth * 100) / 100}px)` : "none";
  if (connector && endpoints) {
    const { start, end } = endpoints;
    return `Connector ${preset} "${name}" in ${location}. Outline ${outline}. `
      + `Start ${start.cell} (${start.x}, ${start.y}), ${describeLineEnd(connector.headEnd)}${describeConnection(connector.startConnection, targets)}. `
      + `End ${end.cell} (${end.x}, ${end.y}), ${describeLineEnd(connector.tailEnd)}${describeConnection(connector.endConnection, targets)}. Rotation ${rotation}°. Drawing order ${order}.`
      + grouping + (shape.adjustments ? ` Geometry adjustments ${Object.entries(shape.adjustments).map(([key, value]) => `${key} = ${value}`).join(", ")}.` : "");
  }
  return `${preset === "textBox" ? "Text box" : "Shape " + preset} "${name}" in ${location}. `
    + `Fill ${style.fill ?? "none"}, outline ${outline}, `
    + `text ${style.color} in ${style.font ?? "default font"} ${style.size}pt${style.bold ? " bold" : ""}${style.italic ? " italic" : ""}, ${style.horizontal}/${style.vertical}.`
    + ` Frame ${position.from.cell} (${position.from.x}, ${position.from.y}) to ${position.to.cell} (${position.to.x}, ${position.to.y}).`
    + ` Rotation ${rotation}°. Drawing order ${order}.` + grouping
    + (text ? "\n" + boundedText(text, 640) : "");
}
