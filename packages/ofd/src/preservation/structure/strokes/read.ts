import type { SourceBase } from "../../model/types";
import { sourceChild } from "../../xml/parse";
import { sourceResources } from "../../resources/read";
import { readScenePath } from "../../../scene/read/path";
import type { OFDSourceStrokePath } from "./types";

/**
 * Reads only directly expressed opaque RGB line paths; unknown paint is never guessed.
 * @param base - Current source graph.
 * @param key - Existing native drawing.
 * @returns Exact simple paint, or undefined for unsupported source semantics.
 */
export function readSourceStrokePath(
  base: SourceBase,
  key: string
): OFDSourceStrokePath | undefined {
  const entry = base.objects.get(key);
  const node = entry?.element;

  if (
    !entry ||
    !node ||
    entry.object.kind !== "PathObject" ||
    !entry.object.transformable ||
    entry.object.ctm.some((value, i) => value !== [1, 0, 0, 1, 0, 0][i])
  ) {
    return undefined;
  }
  // Direct paint is only authoritative when no enclosing group contributes paint or transforms.
  for (let parent = node.parent; parent; parent = parent.parent) {
    if (["DrawParam", "Alpha", "CTM"].some(name => parent.attributes.has(name))) {
      return undefined;
    }
  }

  const permitted = new Set([
    "ID",
    "Boundary",
    "CTM",
    "Stroke",
    "Fill",
    "LineWidth",
    "Cap",
    "Join",
    "DashPattern"
  ]);

  if (
    [...node.attributes.keys()].some(name => !permitted.has(name) && !name.startsWith("xmlns")) ||
    node.attributes.get("Fill")?.value !== "false" ||
    ![undefined, "Butt"].includes(node.attributes.get("Cap")?.value) ||
    ![undefined, "Miter"].includes(node.attributes.get("Join")?.value)
  ) {
    return undefined;
  }

  const color = sourceChild(node, "StrokeColor");
  const data = sourceChild(node, "AbbreviatedData");

  if (
    !color ||
    !data ||
    color.children.length ||
    node.children.length !== 2 ||
    [...color.attributes.keys()].some(name => !["ColorSpace", "Value"].includes(name))
  ) {
    return undefined;
  }

  const spaceId =
    color.attributes.get("ColorSpace")?.value ??
    sourceChild(
      sourceChild(base.xml.get(entry.object.documentPath)!.root, "CommonData")!,
      "DefaultCS"
    )?.text.trim();
  const space = spaceId && sourceResources(base, entry).get(spaceId)?.node;

  if (
    spaceId &&
    (!space ||
      space.localName !== "ColorSpace" ||
      space.attributes.get("Type")?.value !== "RGB" ||
      (space.attributes.get("BitsPerComponent")?.value ?? "8") !== "8")
  ) {
    return undefined;
  }

  const channels = color.attributes.get("Value")?.value.trim().split(/\s+/u).map(Number);
  const width = Number(node.attributes.get("LineWidth")?.value);
  const stroke = node.attributes.get("Stroke")?.value ?? "true";
  const dash = node.attributes.get("DashPattern")?.value.trim().split(/\s+/u).map(Number) ?? [];

  if (
    !channels ||
    channels.length !== 3 ||
    channels.some(n => !Number.isInteger(n) || n < 0 || n > 255) ||
    !Number.isFinite(width) ||
    width <= 0 ||
    width > 20 ||
    !["true", "false"].includes(stroke) ||
    dash.some(n => !Number.isFinite(n) || n <= 0) ||
    dash.length > 16
  ) {
    return undefined;
  }
  try {
    const commands = readScenePath(data.text);
    if (
      commands.some((command, i) => command.type !== (i % 2 ? "line" : "move")) ||
      commands.length % 2
    ) {
      return undefined;
    }
    return Object.freeze({
      id: entry.object.id,
      boundary: entry.object.boundary,
      commands,
      width,
      stroke: stroke === "true",
      dash: Object.freeze(dash),
      color: `#${channels
        .map(n => n.toString(16).padStart(2, "0"))
        .join("")
        .toUpperCase()}`
    });
  } catch {
    return undefined;
  }
}
