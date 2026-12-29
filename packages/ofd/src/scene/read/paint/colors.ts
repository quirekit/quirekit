import { OFDSourceError } from "../../../preservation/error";
import { sourceChild, sourceChildren } from "../../../preservation/xml/parse";
import type { SourceElement } from "../../../preservation/xml/types";
import type { OFDMeshColor, OFDSceneMesh, OFDSceneShading } from "../../types";
import { sceneColorComponents, sceneNumber, sceneReference } from "../helpers";
import { readSceneShading } from "../shading";
import type { SceneResources } from "../types";
import { readSceneMesh } from "./mesh";

// A large lattice may address the same immutable palette at every vertex.
const palettes = new WeakMap<SourceElement, readonly SourceElement[]>();

/**
 * @param node - Colour declaration.
 * @param resources - Color spaces.
 * @param report - Preview recovery sink.
 * @returns Solid colour, one-dimensional shading, mesh, or none for an unsupported paint.
 */
export function readDrawnColor(
  node: SourceElement | undefined,
  resources: SceneResources,
  report?: (message: string) => void
): string | OFDSceneShading | OFDSceneMesh {
  if (node && node.children.some(item => ["GouraudShd", "LaGouraudShd", "LaGourandShd"].includes(item.localName))) {
    try {
      return readSceneMesh(node, basic => basicChannels(basic, resources, report), report);
    } catch (error) {
      const reason = error instanceof Error ? error.message : "控制点无效。";
      report?.(`高洛德渐变暂不能预览，已跳过该颜色层。${reason}`);
      return "none";
    }
  }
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
 * Formats a basic colour for SVG.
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
  if (!node) return "#000000";
  const [r, g, b, alpha] = basicChannels(node, resources, report);
  return `rgba(${r},${g},${b},${alpha / 255})`;
}

/**
 * Resolves RGB, gray, CMYK and indexed colours before either formatting or interpolation.
 * @param node - Basic colour declaration.
 * @param resources - Current colour space dictionary.
 * @param report - Optional diagnostic sink.
 * @returns RGB bytes and straight alpha.
 */
function basicChannels(node: SourceElement, resources: SceneResources, report?: (message: string) => void): OFDMeshColor {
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

  if (raw === undefined && index !== undefined) {
    const palette = space && sourceChild(space, "Palette");
    if (!palette || !/^\+?\d+$/u.test(index.trim())) throw new OFDSourceError("颜色索引无效。");
    let entries = palettes.get(palette);
    if (!entries) {
      entries = sourceChildren(palette, "CV");
      palettes.set(palette, entries);
    }
    raw = entries[Number(index)]?.text.trim();
    if (raw === undefined) throw new OFDSourceError("颜色索引超出调色板范围。");
  }

  // Table 26 uses zero for every channel when neither Value nor Index is specified.
  const count = kind === "GRAY" ? 1 : kind === "CMYK" ? 4 : 3;
  const channels = raw === undefined ? Array<number>(count).fill(0) : sceneColorComponents(raw);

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
  return [rgb[0]!, rgb[1]!, rgb[2]!, alpha];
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
