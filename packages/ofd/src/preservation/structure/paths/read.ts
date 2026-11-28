import type { SourceBase } from "../../model/types";
import { sourceChild } from "../../xml/parse";
import { sourceResources } from "../../resources/read";
import { readScenePath } from "../../../scene/read/path";
import type { OFDNativePath, OFDNativePathStroke } from "./types";

const permitted = new Set([
  "ID",
  "Boundary",
  "Stroke",
  "Fill",
  "LineWidth",
  "Cap",
  "Join",
  "DashPattern"
]);

/**
 * Reads a path only when its paint is fully explicit opaque RGB, as written by `replace-paths`; anything else is undefined.
 * @param base - Current source graph.
 * @param key - Existing native drawing.
 * @returns Exact path, or undefined.
 */
export function readSourcePath(base: SourceBase, key: string): OFDNativePath | undefined {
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
  // Enclosing paint or transforms would change what the direct attributes mean.
  for (let parent = node.parent; parent; parent = parent.parent) {
    if (["DrawParam", "Alpha", "CTM"].some(name => parent.attributes.has(name))) {
      return undefined;
    }
  }
  if ([...node.attributes.keys()].some(name => !permitted.has(name) && !name.startsWith("xmlns"))) {
    return undefined;
  }

  const fill = node.attributes.get("Fill")?.value ?? "false";
  const stroke = node.attributes.get("Stroke")?.value ?? "true";

  if (!["true", "false"].includes(fill) || !["true", "false"].includes(stroke)) {
    return undefined;
  }

  const fillColor = sourceChild(node, "FillColor");
  const strokeColor = sourceChild(node, "StrokeColor");
  const data = sourceChild(node, "AbbreviatedData");

  if (
    !data ||
    node.children.length !== 1 + (fillColor ? 1 : 0) + (strokeColor ? 1 : 0) ||
    (fill === "true" && !fillColor) ||
    (stroke === "true" && !strokeColor)
  ) {
    return undefined;
  }

  const color = (element: typeof fillColor) => {
    if (
      !element ||
      element.children.length ||
      [...element.attributes.keys()].some(name => !["ColorSpace", "Value"].includes(name))
    ) {
      return undefined;
    }

    const spaceId =
      element.attributes.get("ColorSpace")?.value ??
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

    const channels = element.attributes.get("Value")?.value.trim().split(/\s+/u).map(Number);

    if (
      !channels ||
      channels.length !== 3 ||
      channels.some(n => !Number.isInteger(n) || n < 0 || n > 255)
    ) {
      return undefined;
    }
    return `#${channels
      .map(n => n.toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase()}`;
  };
  let outline: OFDNativePathStroke | null = null;

  if (stroke === "true") {
    const width = Number(node.attributes.get("LineWidth")?.value ?? "0.353");
    const value = color(strokeColor);
    const cap = node.attributes.get("Cap")?.value ?? "Butt";
    const join = node.attributes.get("Join")?.value ?? "Miter";
    const dash = node.attributes.get("DashPattern")?.value.trim().split(/\s+/u).map(Number) ?? [];

    if (
      !value ||
      !Number.isFinite(width) ||
      width <= 0 ||
      width > 20 ||
      !["Butt", "Round", "Square"].includes(cap) ||
      !["Miter", "Round", "Bevel"].includes(join) ||
      dash.length > 16 ||
      dash.some(n => !Number.isFinite(n) || n <= 0)
    ) {
      return undefined;
    }

    outline = Object.freeze({
      color: value,
      width,
      dash: Object.freeze(dash),
      cap: cap as OFDNativePathStroke["cap"],
      join: join as OFDNativePathStroke["join"]
    });
  }

  const filled = fill === "true" ? color(fillColor) : null;

  if (filled === undefined) {
    return undefined;
  }
  try {
    const commands = readScenePath(data.text);
    if (commands[0]?.type !== "move") {
      return undefined;
    }
    return Object.freeze({
      id: entry.object.id,
      boundary: entry.object.boundary,
      commands,
      fill: filled,
      stroke: outline
    });
  } catch {
    return undefined;
  }
}
