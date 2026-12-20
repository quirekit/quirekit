import { OFDSourceError } from "../../preservation/error";
import { parseSourceDeltas } from "../../preservation/text/placement";
import { sourceChild, sourceChildren } from "../../preservation/xml/parse";
import type { SourceElement } from "../../preservation/xml/types";
import type { OFDSceneBlendMode, OFDSceneGraphic, OFDScenePaint, OFDScenePattern } from "../types";
import { parseSourceMatrix } from "../../preservation/model/matrix";
import { sceneBoolean, sceneNumber, sceneReference } from "./helpers";
import type { SceneResources } from "./types";
import { readDrawnColor } from "./paint/colors";

/** OFD `BlendMode` values and the CSS blend modes drawing them. */
const blendModes: Readonly<Record<string, OFDSceneBlendMode>> = {
  Multiply: "multiply",
  Screen: "screen",
  Overlay: "overlay",
  Darken: "darken",
  Lighten: "lighten",
  ColorDodge: "color-dodge",
  ColorBurn: "color-burn",
  HardLight: "hard-light",
  SoftLight: "soft-light",
  Difference: "difference",
  Exclusion: "exclusion",
  Hue: "hue",
  Saturation: "saturation",
  Color: "color",
  Luminosity: "luminosity"
};

/**
 * Resolves object style after inherited drawing-parameter declarations.
 * @param node - Original graphic object.
 * @param resources - Current resource dictionaries.
 * @param report - Optional sink for explicit preview recoveries.
 * @returns Fully resolved paint in local millimetres.
 */
export function readScenePaint(
  node: SourceElement,
  resources: SceneResources,
  report?: (message: string) => void,
  cell?: (content: SourceElement) => readonly OFDSceneGraphic[]
): OFDScenePaint {
  const effective = inheritDrawParam(node, resources, new Set(), report);
  const text = node.localName === "TextObject";
  const cap = effective.attributes.get("Cap")?.value ?? "Butt";
  const join = effective.attributes.get("Join")?.value ?? "Miter";
  const caps = { Butt: "butt", Round: "round", Square: "square" } as const;
  const joins = { Miter: "miter", Round: "round", Bevel: "bevel" } as const;

  if (!(cap in caps) || !(join in joins)) {
    throw new OFDSourceError("暂不支持此线端或连接样式。");
  }
  // Producers occasionally write a negative width or an alpha beyond 0–255; the preview draws the nearest valid value.
  const writtenWidth = sceneNumber(effective, "LineWidth", 0.353);
  const writtenAlpha = sceneNumber(effective, "Alpha", 255);
  const width = Math.abs(writtenWidth);
  const alpha = Math.min(Math.max(writtenAlpha, 0), 255);

  if (width !== writtenWidth || alpha !== writtenAlpha) {
    report?.("线宽或透明度超出取值范围，按最接近的有效值显示。");
  }
  // `BlendMode` is outside the 2016 schema but common in producers' annotation appearances; unknown values draw normally.
  const blend =
    blendModes[
      effective.attributes.get("BlendMode")?.value ?? node.attributes.get("BlendMode")?.value ?? ""
    ];
  // A pattern fill tiles its cell and axial or radial gradients are drawn; other shadings this preview cannot draw,
  // such as Gouraud shading, are left out instead of covering what lies below.
  const fillColor = sourceChild(effective, "FillColor");
  const pattern = fillColor && sourceChild(fillColor, "Pattern");
  const filled = sceneBoolean(node, "Fill", text);
  const stroked = sceneBoolean(node, "Stroke", !text);
  const fillPattern = filled && pattern ? readPattern(pattern, report, cell) : undefined;
  const fill = filled && !pattern ? readDrawnColor(fillColor, resources, report) : "none";
  const stroke = stroked
    ? readDrawnColor(sourceChild(effective, "StrokeColor"), resources, report)
    : "none";
  return Object.freeze({
    fill: typeof fill === "string" ? fill : "none",
    stroke: typeof stroke === "string" ? stroke : "none",
    lineWidth: width,
    dash: parseSourceDeltas(effective.attributes.get("DashPattern")?.value) ?? Object.freeze([]),
    dashOffset: sceneNumber(effective, "DashOffset", 0),
    cap: caps[cap as keyof typeof caps],
    join: joins[join as keyof typeof joins],
    miterLimit: sceneNumber(effective, "MiterLimit", 3.528),
    fillRule: effective.attributes.get("Rule")?.value === "Even-Odd" ? "evenodd" : "nonzero",
    opacity: alpha / 255,
    ...(blend ? { blendMode: blend } : {}),
    ...(fillPattern ? { fillPattern } : {}),
    ...(typeof fill === "object" ? { fillShading: fill } : {}),
    ...(typeof stroke === "object" ? { strokeShading: stroke } : {})
  });
}

/**
 * Resolves Relative drawing parameters before applying direct overrides.
 * @param node - Graphic or DrawParam declaration.
 * @param resources - Current dictionaries.
 * @param seen - Active reference chain.
 * @param report - Preview recovery sink.
 * @returns Merged attributes and direct colour children.
 */
function inheritDrawParam(
  node: SourceElement,
  resources: SceneResources,
  seen: Set<string>,
  report?: (message: string) => void
): SourceElement {
  const reference = node.attributes.get(
    node.localName === "DrawParam" ? "Relative" : "DrawParam"
  )?.value;
  if (!reference) {
    return node;
  }

  const id = sceneReference(reference);

  if (seen.has(id) || seen.size >= 128) {
    throw new OFDSourceError("绘制参数存在循环引用。");
  }

  seen.add(id);
  const parameter = resources.drawParams.get(id);
  // A reference to a parameter the document lacks inherits nothing; the graphic's own attributes still apply.
  if (!parameter) {
    report?.(`绘制参数 ${id} 不存在，按图元自身属性显示。`);
    return node;
  }

  const inherited = inheritDrawParam(parameter, resources, seen, report);
  const children = [...node.children];

  for (const name of ["FillColor", "StrokeColor"]) {
    if (!sourceChild(node, name)) {
      children.push(...sourceChildren(inherited, name));
    }
  }
  return { ...node, attributes: new Map([...inherited.attributes, ...node.attributes]), children };
}

/**
 * Reads a pattern fill: its cell size, steps, placement and the cell's graphics.
 * @param node - Pattern declaration.
 * @param report - Preview recovery sink.
 * @param cell - Reads the cell's graphics.
 * @returns The pattern, or undefined when it cannot be drawn, which is reported.
 */
function readPattern(
  node: SourceElement,
  report?: (message: string) => void,
  cell?: (content: SourceElement) => readonly OFDSceneGraphic[]
): OFDScenePattern | undefined {
  const width = sceneNumber(node, "Width", 0);
  const height = sceneNumber(node, "Height", 0);
  const xStep = sceneNumber(node, "XStep", width);
  const yStep = sceneNumber(node, "YStep", height);
  const content = sourceChild(node, "CellContent");

  if (
    !cell ||
    !content ||
    ![width, height, xStep, yStep].every(value => Number.isFinite(value) && value > 0)
  ) {
    report?.("底纹无法预览，已不显示这层填充；原件保持不变。");
    return undefined;
  }
  return Object.freeze({
    width,
    height,
    xStep,
    yStep,
    ctm: parseSourceMatrix(node.attributes.get("CTM")?.value),
    relativeTo:
      node.attributes.get("RelativeTo")?.value === "Page" ? ("page" as const) : ("object" as const),
    children: cell(content)
  });
}
