import { OFDSourceError } from "../../../preservation/error";
import { sourceChild, sourceChildren } from "../../../preservation/xml/parse";
import type { SourceElement } from "../../../preservation/xml/types";
import type { OFDSceneShading } from "../../types";
import { sceneColorComponents, sceneNumber, sceneReference } from "../helpers";
import { readSceneShading } from "../shading";
import type { SceneResources } from "../types";

/**
 * @param node - Colour declaration.
 * @param resources - Color spaces.
 * @param report - Preview recovery sink.
 * @returns The colour, an axial or radial gradient, or none for a shading this preview cannot draw, which is reported
 * instead of covering the page.
 */
export function readDrawnColor(
  node: SourceElement | undefined,
  resources: SceneResources,
  report?: (message: string) => void
): string | OFDSceneShading {
  const shading = node && (sourceChild(node, "AxialShd") ?? sourceChild(node, "RadialShd"));

  if (shading) {
    return (
      readSceneShading(shading, color => readColor(color, resources, report), report) ?? "none"
    );
  }
  if (node?.children.length) {
    report?.("此渐变或底纹暂不能预览，已不显示这层颜色；原件保持不变。");
    return "none";
  }
  return readColor(node, resources, report);
}

/**
 * Resolves basic RGB, gray, CMYK and indexed colours using declared bit depth.
 * @param node - Optional colour declaration.
 * @param resources - Color-space dictionary.
 * @param report - Optional sink for explicit preview recoveries.
 * @returns Browser colour string with channel alpha.
 */
function readColor(
  node: SourceElement | undefined,
  resources: SceneResources,
  report?: (message: string) => void
): string {
  if (!node) {
    return "#000000";
  }
  if (node.children.length) {
    throw new OFDSourceError("此渐变或底纹需要扩展预览能力。");
  }

  const reference = node.attributes.get("ColorSpace")?.value;
  const space = reference
    ? resources.colorSpaces.get(sceneReference(reference))
    : resources.defaultColorSpace;
  const recovered = !!reference && !space;

  if (recovered) {
    // Only an explicit byte RGB triple can be previewed without inventing an unknown colour model.
    const direct = sceneColorComponents(node.attributes.get("Value")?.value ?? "") ?? [];
    if (
      resources.defaultColorSpace ||
      node.attributes.has("Index") ||
      direct.length !== 3 ||
      direct.some(channel => !Number.isInteger(channel) || channel < 0 || channel > 255)
    ) {
      throw new OFDSourceError("颜色空间资源缺失。");
    }
  }

  const kind = space?.attributes.get("Type")?.value ?? "RGB";
  const maximum = 2 ** (space ? sceneNumber(space, "BitsPerComponent", 8) : 8) - 1;
  let raw = node.attributes.get("Value")?.value;
  const index = node.attributes.get("Index")?.value;

  if (index !== undefined) {
    const palette = space && sourceChild(space, "Palette");
    raw = palette ? sourceChildren(palette, "CV")[Number(index)]?.text.trim() : undefined;
  }

  const channels = raw === undefined ? [] : sceneColorComponents(raw);

  if (!channels) {
    throw new OFDSourceError("颜色值无效。");
  }
  if (
    !Number.isFinite(maximum) ||
    maximum < 1 ||
    channels.some(value => value < 0 || value > maximum)
  ) {
    throw new OFDSourceError("颜色通道超出范围。");
  }

  const values = channels.map(value => Math.round((value / maximum) * 255));
  let rgb: readonly number[];

  if (kind === "RGB" && values.length === 3) {
    rgb = values;
  } else if (kind === "GRAY" && values.length === 1) {
    rgb = [values[0]!, values[0]!, values[0]!];
  } else if (kind === "CMYK" && values.length === 4) {
    rgb = cmykToRgb(channels.map(value => value / maximum));
  } else {
    throw new OFDSourceError(`暂不支持 ${kind} 颜色描述。`);
  }

  const alpha = sceneNumber(node, "Alpha", 255);

  if (alpha < 0 || alpha > 255) {
    throw new OFDSourceError("颜色透明度无效。");
  }
  if (recovered) {
    report?.(`颜色空间引用 ${reference} 不存在，已按 8 位 RGB 预览；原件保持不变。`);
  }
  return `rgba(${rgb.join(",")},${alpha / 255})`;
}

/**
 * Converts device CMYK ink coverage to display RGB without a colour profile; an embedded ICC profile is not applied.
 * @param ink - Cyan, magenta, yellow and black coverage in 0..1.
 * @returns RGB bytes.
 */
function cmykToRgb(ink: readonly number[]): readonly number[] {
  const black = 1 - ink[3]!;
  return ink.slice(0, 3).map(value => Math.round(255 * (1 - value) * black));
}
