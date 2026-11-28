import type { OFDPathCommand } from "../../model/types";
import { OFDSourceError } from "../../preservation/error";
import { sourceNumber } from "../../preservation/model/matrix";
import { ofdNamespace, sourceChildren } from "../../preservation/xml/parse";
import type { SourceElement } from "../../preservation/xml/types";
import type { OFDActionArea } from "../types";

/** Parses the ordered non-abbreviated subpaths of an explicit activation region.
 * @param region - Native Region element.
 * @returns Closed areas in the action owner's coordinate space.
 */
export function readOFDActionRegion(region: SourceElement): readonly OFDActionArea[] {
  const areas = sourceChildren(region, "Area");
  if (!areas.length || areas.length !== region.children.length) {
    throw new OFDSourceError("动作区域缺少有效的 Area。");
  }
  return Object.freeze(areas.map(readArea));
}

/** Resolves omitted cubic controls against each segment's current point.
 * @param area - Native Area with its initial point.
 * @returns Drawing operations in source order.
 */
function readArea(area: SourceElement): OFDActionArea {
  const start = readPoint(area, "Start");
  if (!area.children.length || area.children.length > 100_000) {
    throw new OFDSourceError("动作区域的路径数量无效。");
  }
  let subpath = start;
  let current = start;
  const commands: OFDPathCommand[] = [];
  for (const segment of area.children) {
    const command = readSegment(segment, current);
    if (command.type === "close") {
      current = subpath;
    } else {
      current = [command.x, command.y];
      if (command.type === "move") subpath = current;
    }
    commands.push(Object.freeze(command));
  }
  return Object.freeze({ start: Object.freeze(start), commands: Object.freeze(commands) });
}

/** Reads one path segment while keeping the current-point rule in the caller.
 * @param element - Native path instruction.
 * @param current - Start of the current instruction.
 * @returns Equivalent shape instruction.
 */
function readSegment(element: SourceElement, current: readonly [number, number]): OFDPathCommand {
  if (element.namespace === ofdNamespace) {
    switch (element.localName) {
      case "Move":
      case "Line": {
        const [x, y] = readPoint(element, "Point1");
        return { type: element.localName === "Move" ? "move" : "line", x, y };
      }
      case "QuadraticBezier": {
        const [controlX, controlY] = readPoint(element, "Point1");
        const [x, y] = readPoint(element, "Point2");
        return { type: "quadratic", controlX, controlY, x, y };
      }
      case "CubicBezier": {
        const endpoint = readPoint(element, "Point3");
        const [control1X, control1Y] = element.attributes.has("Point1") ? readPoint(element, "Point1") : current;
        const [control2X, control2Y] = element.attributes.has("Point2") ? readPoint(element, "Point2") : endpoint;
        return { type: "cubic", control1X, control1Y, control2X, control2Y, x: endpoint[0], y: endpoint[1] };
      }
      case "Arc":
        return readArc(element, current);
      case "Close":
        return { type: "close" };
    }
  }
  throw new OFDSourceError("动作区域包含无法识别的路径指令。");
}

/** Applies the standard's ellipse-size and angle rules before translating to radii.
 * @param element - Native Arc instruction.
 * @param current - Start of the arc.
 * @returns An arc or its specified straight-line degeneration.
 */
function readArc(element: SourceElement, current: readonly [number, number]): OFDPathCommand {
  const [x, y] = readPoint(element, "EndPoint");
  const size = element.attributes.get("EllipseSize")?.value.trim();
  const rotation = sourceNumber(element.attributes.get("RotationAngle")?.value.trim() ?? "") % 360;
  const largeArc = readBoolean(element, "LargeArc");
  const sweep = readBoolean(element, "SweepDirection");
  if (size === undefined || (x === current[0] && y === current[1])) {
    throw new OFDSourceError("动作区域的圆弧参数无效。");
  }
  const [first = 0, second] = size ? size.split(/\s+/u, 2).map(value => Math.abs(sourceNumber(value))) : [];
  if (first === 0 || second === 0) return { type: "line", x, y };
  const radiusX = second === undefined ? first : Math.max(first, second) / 2;
  const radiusY = second === undefined ? first : Math.min(first, second) / 2;
  return { type: "arc", radiusX, radiusY, rotation, largeArc, sweep, x, y };
}

/** @param element - Element declaring a point.
 * @param name - Standard ST_Pos attribute name.
 * @returns A finite two-dimensional point.
 */
function readPoint(element: SourceElement, name: string): [number, number] {
  const values = element.attributes.get(name)?.value.trim().split(/\s+/u) ?? [];
  if (values.length !== 2) throw new OFDSourceError(`动作区域的 ${name} 坐标无效。`);
  return [sourceNumber(values[0]!), sourceNumber(values[1]!)];
}

/** @param element - Element declaring a required flag.
 * @param name - Standard boolean attribute name.
 * @returns XML Schema boolean value.
 */
function readBoolean(element: SourceElement, name: string): boolean {
  const value = element.attributes.get(name)?.value.trim();
  if (value === "true" || value === "1") return true;
  if (value === "false" || value === "0") return false;
  throw new OFDSourceError(`动作区域的 ${name} 标志无效。`);
}
