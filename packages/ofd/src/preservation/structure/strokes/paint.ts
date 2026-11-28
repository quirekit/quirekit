import type { OFDStrokePath } from "./types";
import { OFDSourceError } from "../../error";
import { copySourceBoundary } from "../../model/boundary";
import { formatOFDBox, formatOFDPath } from "../../../writer/format";
import { ofdNamespace } from "../../xml/parse";

/**
 * Serializes finite line-only geometry with explicit RGB paint and no inherited defaults.
 * @param path - Complete native stroke.
 * @param colorSpace - Explicit RGB resource if needed.
 * @returns Standards-compatible PathObject XML.
 */
export function serializeSourceStroke(path: OFDStrokePath, colorSpace?: string): string {
  const box = copySourceBoundary(path.boundary);

  if (
    box.width <= 0 ||
    box.height <= 0 ||
    !Number.isFinite(path.width) ||
    path.width <= 0 ||
    path.width > 20 ||
    typeof path.color !== "string" ||
    !/^#[\da-f]{6}$/iu.test(path.color) ||
    !Array.isArray(path.dash) ||
    path.dash.length > 16 ||
    path.dash.some(value => !Number.isFinite(value) || value <= 0) ||
    !Array.isArray(path.commands) ||
    path.commands.length < 2 ||
    path.commands.length > 20_000 ||
    path.commands.length % 2 ||
    path.commands.some(
      (command, i) =>
        command.type !== (i % 2 ? "line" : "move") ||
        !("x" in command) ||
        !Number.isFinite(command.x) ||
        !Number.isFinite(command.y) ||
        Math.abs(command.x) > 100_000 ||
        Math.abs(command.y) > 100_000
    )
  ) {
    throw new OFDSourceError("Invalid native stroke path.");
  }

  const rgb = [1, 3, 5].map(at => Number.parseInt(path.color.slice(at, at + 2), 16)).join(" ");
  return (
    `<ofd:PathObject xmlns:ofd="${ofdNamespace}" ID="${path.id}" Boundary="${formatOFDBox(box)}" Stroke="true" Fill="false" LineWidth="${path.width}" Cap="Butt" Join="Miter"${path.dash.length ? ` DashPattern="${path.dash.join(" ")}"` : ""}>` +
    `<ofd:StrokeColor${colorSpace ? ` ColorSpace="${colorSpace}"` : ""} Value="${rgb}"/><ofd:AbbreviatedData>${formatOFDPath(path.commands)}</ofd:AbbreviatedData></ofd:PathObject>`
  );
}
