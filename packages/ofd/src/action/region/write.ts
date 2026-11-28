import type { OFDPathCommand } from "../../model/types";
import { formatOFDNumber } from "../../writer/format";
import { ofdXmlElement, type OFDXmlElement } from "../../xml";
import type { OFDActionArea } from "../types";

/** @param areas - Validated subpaths, in action-local units.
 * @returns Standard Region preceding the action target.
 */
export function compileOFDActionRegion(areas: readonly OFDActionArea[]): OFDXmlElement {
  return ofdXmlElement("ofd:Region", {}, areas.map(area =>
    ofdXmlElement("ofd:Area", { Start: point(...area.start) }, area.commands.map(compileSegment))
  ));
}

/** @param command - Validated drawing operation.
 * @returns Non-abbreviated path instruction.
 */
function compileSegment(command: OFDPathCommand): OFDXmlElement {
  switch (command.type) {
    case "move":
    case "line":
      return ofdXmlElement(command.type === "move" ? "ofd:Move" : "ofd:Line", { Point1: point(command.x, command.y) });
    case "quadratic":
      return ofdXmlElement("ofd:QuadraticBezier", {
        Point1: point(command.controlX, command.controlY),
        Point2: point(command.x, command.y)
      });
    case "cubic":
      return ofdXmlElement("ofd:CubicBezier", {
        Point1: point(command.control1X, command.control1Y),
        Point2: point(command.control2X, command.control2Y),
        Point3: point(command.x, command.y)
      });
    case "arc": {
      // The standard measures rotation from the long axis, and the pair contains full axis lengths.
      const vertical = command.radiusY > command.radiusX;
      const major = Math.max(command.radiusX, command.radiusY);
      const minor = Math.min(command.radiusX, command.radiusY);
      return ofdXmlElement("ofd:Arc", {
        SweepDirection: command.sweep,
        LargeArc: command.largeArc,
        RotationAngle: formatOFDNumber((command.rotation % 360 + (vertical ? 90 : 0)) % 360),
        EllipseSize: point(2 * major, 2 * minor),
        EndPoint: point(command.x, command.y)
      });
    }
    case "close":
      return ofdXmlElement("ofd:Close");
  }
}

/** @param x - Horizontal component.
 * @param y - Vertical component.
 * @returns Space-delimited OFD numeric pair.
 */
function point(x: number, y: number): string {
  return `${formatOFDNumber(x)} ${formatOFDNumber(y)}`;
}
