import type { OFDPathCommand } from "../../../model/types";
import { formatOFDBox, formatOFDPath } from "../../../writer/format";
import { OFDSourceError } from "../../error";
import { copySourceBoundary } from "../../model/boundary";
import { ofdNamespace } from "../../xml/parse";
import type { OFDNativePath } from "./types";

const caps = new Set(["Butt", "Round", "Square"]);
const joins = new Set(["Miter", "Round", "Bevel"]);

/**
 * Serializes one validated path with explicit paint, so readers never fall back to defaults.
 * @param path - Complete native path.
 * @param colorSpace - Explicit RGB resource if the document declares a default.
 * @returns Standards-compatible PathObject XML.
 */
export function serializeSourcePath(path: OFDNativePath, colorSpace?: string): string {
  const box = copySourceBoundary(path.boundary);
  const stroke = path.stroke;

  if (
    box.width <= 0 ||
    box.height <= 0 ||
    !validCommands(path.commands) ||
    (path.fill !== null && !isColor(path.fill)) ||
    (stroke !== null &&
      (typeof stroke !== "object" ||
        !isColor(stroke.color) ||
        !Number.isFinite(stroke.width) ||
        stroke.width <= 0 ||
        stroke.width > 20 ||
        !Array.isArray(stroke.dash) ||
        stroke.dash.length > 16 ||
        stroke.dash.some(value => !Number.isFinite(value) || value <= 0) ||
        !caps.has(stroke.cap) ||
        !joins.has(stroke.join)))
  ) {
    throw new OFDSourceError("Invalid native path.");
  }

  const space = colorSpace ? ` ColorSpace="${colorSpace}"` : "";
  const attributes =
    `ID="${path.id}" Boundary="${formatOFDBox(box)}" Stroke="${stroke !== null}" Fill="${path.fill !== null}"` +
    (stroke
      ? ` LineWidth="${stroke.width}" Cap="${stroke.cap}" Join="${stroke.join}"${stroke.dash.length ? ` DashPattern="${stroke.dash.join(" ")}"` : ""}`
      : "");
  return (
    `<ofd:PathObject xmlns:ofd="${ofdNamespace}" ${attributes}>` +
    // CT_Path orders StrokeColor before FillColor.
    (stroke ? `<ofd:StrokeColor${space} Value="${rgb(stroke.color)}"/>` : "") +
    (path.fill !== null ? `<ofd:FillColor${space} Value="${rgb(path.fill)}"/>` : "") +
    `<ofd:AbbreviatedData>${formatOFDPath(path.commands)}</ofd:AbbreviatedData></ofd:PathObject>`
  );
}

/**
 * @param value - Candidate color.
 * @returns Whether it is opaque six-digit sRGB.
 */
function isColor(value: unknown): value is string {
  return typeof value === "string" && /^#[\da-f]{6}$/iu.test(value);
}

/**
 * @param color - Validated hexadecimal color.
 * @returns Native RGB components.
 */
function rgb(color: string): string {
  return [1, 3, 5].map(at => Number.parseInt(color.slice(at, at + 2), 16)).join(" ");
}

/**
 * Requires bounded finite commands that begin with a move, so serialized data cannot inject markup.
 * @param commands - Candidate commands.
 * @returns Whether every command is well formed.
 */
function validCommands(commands: readonly OFDPathCommand[]): boolean {
  if (
    !Array.isArray(commands) ||
    commands.length < 2 ||
    commands.length > 20_000 ||
    commands[0]?.type !== "move"
  ) {
    return false;
  }
  const finite = (...values: unknown[]) =>
    values.every(
      value => typeof value === "number" && Number.isFinite(value) && Math.abs(value) <= 100_000
    );
  return commands.every(command => {
    if (command.type === "move" || command.type === "line") {
      return finite(command.x, command.y);
    }
    if (command.type === "quadratic") {
      return finite(command.controlX, command.controlY, command.x, command.y);
    }
    if (command.type === "cubic") {
      return finite(
        command.control1X,
        command.control1Y,
        command.control2X,
        command.control2Y,
        command.x,
        command.y
      );
    }
    if (command.type === "arc") {
      return (
        finite(command.radiusX, command.radiusY, command.rotation, command.x, command.y) &&
        typeof command.largeArc === "boolean" &&
        typeof command.sweep === "boolean"
      );
    }
    return command.type === "close";
  });
}
