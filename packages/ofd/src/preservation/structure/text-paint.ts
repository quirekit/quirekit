import type { SourceElement, SourceEdit } from "../xml/types";
import type { OFDTextPaintOverride, OFDTextPaintRectangle } from "./types";
import { editSourceAttribute } from "../xml/edits";
import { sourceChildren, ofdNamespace } from "../xml/parse";
import { copySourceBoundary } from "../model/boundary";
import { OFDSourceError } from "../error";
import type { SourceBase } from "../model/types";
import { sourceResources } from "../resources/read";
import { sourceChild } from "../xml/parse";
import { formatOFDBox, formatOFDPath } from "../../writer/format";
import type { OFDTextStrokePath } from "./types";

/**
 * Resolves an existing 8-bit RGB space without reinterpreting another native color model.
 * @param base - Source graph.
 * @param key - Target drawing context.
 * @returns Explicit RGB ID or the implicit standard default.
 */
export function sourceTextRGBSpace(base: SourceBase, key: string): string | undefined {
  const entry = base.objects.get(key)!;
  const common = sourceChild(base.xml.get(entry.object.documentPath)!.root, "CommonData");
  const defaultId = common && sourceChild(common, "DefaultCS")?.text.trim();

  if (!defaultId) {
    return undefined;
  }

  const resources = sourceResources(base, entry);

  for (const [id, resource] of resources) {
    if (
      resource.node.localName === "ColorSpace" &&
      resource.node.attributes.get("Type")?.value === "RGB" &&
      (resource.node.attributes.get("BitsPerComponent")?.value ?? "8") === "8"
    ) {
      return id;
    }
  }

  throw new OFDSourceError("颜色修改需要页面可用的 8 位 RGB 颜色空间；原始颜色已保留。");
}

/**
 * Encodes a validated opaque sRGB fill.
 * @param color - Public six-digit hexadecimal value.
 * @returns Native RGB components.
 */
function rgb(color: string): string {
  if (typeof color !== "string" || !/^#[\da-f]{6}$/iu.test(color)) {
    throw new OFDSourceError("Text color requires opaque sRGB.");
  }
  return [1, 3, 5].map(at => Number.parseInt(color.slice(at, at + 2), 16)).join(" ");
}

/**
 * Applies only explicitly requested native text attributes.
 * @param element - Original text node.
 * @param style - Typed appearance.
 * @param prefix - Existing namespace prefix.
 * @param edits - Transaction-owned edits.
 * @param colorSpace - Validated explicit RGB resource.
 */
export function editSourceTextPaint(
  element: SourceElement,
  style: OFDTextPaintOverride,
  prefix: string,
  edits: SourceEdit[],
  colorSpace?: string
): void {
  if (style.weight !== undefined) {
    if (
      style.bold !== undefined ||
      !Number.isInteger(style.weight) ||
      style.weight < 100 ||
      style.weight > 900 ||
      style.weight % 100 !== 0
    ) {
      throw new OFDSourceError("Invalid native text weight.");
    }
    editSourceAttribute(element, "Weight", String(style.weight), edits);
  }
  for (const key of ["bold", "italic"] as const) {
    if (style[key] === undefined) {
      continue;
    }
    if (typeof style[key] !== "boolean") {
      throw new OFDSourceError("Text emphasis requires explicit booleans.");
    }
    editSourceAttribute(
      element,
      key === "bold" ? "Weight" : "Italic",
      key === "bold" ? (style.bold ? "700" : "400") : String(style.italic),
      edits
    );
  }
  if (style.color !== undefined) {
    const fill = `<${prefix}FillColor${colorSpace ? ` ColorSpace="${colorSpace}"` : ""} Value="${rgb(style.color)}"/>`;
    const existing = sourceChildren(element, "FillColor");

    if (existing.length) {
      existing.forEach((node, index) =>
        edits.push({ start: node.outerStart, end: node.outerEnd, value: index ? "" : fill })
      );
    } else {
      // Graphic paint precedes TextCode/CGTransform according to the native XSD.
      const at =
        element.children.find(
          child => child.localName === "TextCode" || child.localName === "CGTransform"
        )?.outerStart ?? element.closeAt;
      edits.push({ start: at, end: at, value: fill });
    }

    editSourceAttribute(element, "Fill", "true", edits);
  }
}

/**
 * Serializes a bounded standard rectangle without private editor attributes.
 * @param rectangle - Complete native drawing.
 * @param colorSpace - Explicit page-visible RGB space.
 * @returns Native PathObject XML.
 */
export function serializeSourceTextRectangle(
  rectangle: OFDTextPaintRectangle,
  colorSpace?: string
): string {
  const box = copySourceBoundary(rectangle.boundary);
  if (
    box.width <= 0 ||
    box.height <= 0 ||
    !["background", "foreground"].includes(rectangle.layer)
  ) {
    throw new OFDSourceError("Invalid text paint rectangle.");
  }
  return (
    `<ofd:PathObject xmlns:ofd="${ofdNamespace}" ID="${rectangle.id}" Boundary="${box.x} ${box.y} ${box.width} ${box.height}" Stroke="false" Fill="true">` +
    `<ofd:FillColor${colorSpace ? ` ColorSpace="${colorSpace}"` : ""} Value="${rgb(rectangle.color)}"/><ofd:AbbreviatedData>M 0 0 L ${box.width} 0 L ${box.width} ${box.height} L 0 ${box.height} C</ofd:AbbreviatedData></ofd:PathObject>`
  );
}

/**
 * Serializes a stroked decoration whose subpaths each begin with a move followed by lines or cubic curves.
 * @param path - Complete native stroke.
 * @param colorSpace - Explicit page-visible RGB space.
 * @returns Native PathObject XML.
 */
export function serializeSourceTextStroke(path: OFDTextStrokePath, colorSpace?: string): string {
  const box = copySourceBoundary(path.boundary);
  const commands = path.commands;
  const finite = (...values: number[]) =>
    values.every(value => Number.isFinite(value) && Math.abs(value) <= 100_000);

  if (
    box.width <= 0 ||
    box.height <= 0 ||
    !Number.isFinite(path.width) ||
    path.width <= 0 ||
    path.width > 20 ||
    !Array.isArray(path.dash) ||
    path.dash.length > 16 ||
    path.dash.some(value => !Number.isFinite(value) || value <= 0) ||
    !Array.isArray(commands) ||
    commands.length < 2 ||
    commands.length > 20_000 ||
    commands.at(-1)!.type === "move" ||
    commands.some((command, index) =>
      command.type === "move"
        ? (index > 0 && commands[index - 1]!.type === "move") || !finite(command.x, command.y)
        : command.type === "line"
          ? index === 0 || !finite(command.x, command.y)
          : command.type === "cubic"
            ? index === 0 ||
              !finite(
                command.control1X,
                command.control1Y,
                command.control2X,
                command.control2Y,
                command.x,
                command.y
              )
            : true
    )
  ) {
    throw new OFDSourceError("Invalid text stroke path.");
  }
  return (
    `<ofd:PathObject xmlns:ofd="${ofdNamespace}" ID="${path.id}" Boundary="${formatOFDBox(box)}" Stroke="true" Fill="false" LineWidth="${path.width}" Cap="Butt" Join="Miter"${path.dash.length ? ` DashPattern="${path.dash.join(" ")}"` : ""}>` +
    `<ofd:StrokeColor${colorSpace ? ` ColorSpace="${colorSpace}"` : ""} Value="${rgb(path.color)}"/><ofd:AbbreviatedData>${formatOFDPath(commands)}</ofd:AbbreviatedData></ofd:PathObject>`
  );
}
