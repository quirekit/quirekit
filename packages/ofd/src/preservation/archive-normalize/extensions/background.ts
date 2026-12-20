import { parseSourceBoundary } from "../../model/boundary";
import { readSourcePageArea } from "../../page/read";
import { ofdNamespace, sourceChild } from "../../xml/parse";
import type { SourceElement } from "../../xml/types";
import type { StaticPlan } from "../static-content/types";
import { paintExtension } from "./paint";
import type { OFDArchivePaint } from "./types";

/** Defaults observed for uniform full-page backgrounds. Page ranges and transforms require another handler. */
const defaults: ReadonlyMap<string, string> = new Map([
  ["BackgroundScale", "-1"], ["BackgroundRotate", "0"], ["BackgroundVerticalAlign", "1"],
  ["BackgroundHorizontalAlign", "1"], ["BackgroundVerticalOffset", "0"], ["BackgroundHorizontalOffset", "0"],
  ["BackgroundUnit", "3"], ["BackgroundPageOddEven", "0"], ["BackgroundPageRange", ""]
]);

/** @param node - Producer extension. @returns The verified RGB color or undefined for an unrecognized effect. */
function solidColor(node: SourceElement): readonly [number, number, number] | undefined {
  if (node.attributes.get("AppName")?.value !== "Suwell OFD Reader" || node.text.trim()
    || [...node.attributes.keys()].some(key => !["AppName", "Date"].includes(key))) return;
  const values = new Map<string, string>();
  for (const field of node.children) {
    const key = field.attributes.get("Name")?.value, value = field.attributes.get("Type")?.value;
    if (field.namespace !== ofdNamespace || field.localName !== "Property" || field.children.length || field.text.trim()
      || field.attributes.size !== 2 || !key || value === undefined || values.has(key)) return;
    if (key === "ICV") {
      if (!/^[\da-f]{32}_\d+$/iu.test(value)) return;
    } else if (!["BackgroundColorValue", "BackgroundType", "BackgroundOpacity"].includes(key)) {
      if (!defaults.has(key) || (value !== defaults.get(key) && (!/^-?\d+\.0+$/u.test(value) || String(Number(value)) !== defaults.get(key)))) return;
    }
    values.set(key, value);
  }
  const code = values.get("BackgroundColorValue") ?? "";
  if (values.get("BackgroundType") !== "0" || !/^1(?:\.0+)?$/u.test(values.get("BackgroundOpacity") ?? "")
    || !/^\d+$/u.test(code) || Number(code) > 0xffffff) return;
  return [Number(code) & 255, (Number(code) >> 8) & 255, Number(code) >> 16];
}

/**
 * Recognize the same rectangle even when the producer expanded Boundary and cancelled the offset in CTM.
 * @param page - Physical page root.
 * @param effect - Expected opaque background.
 * @returns Whether the page already paints this exact color first.
 */
function alreadyPainted(page: SourceElement, effect: OFDArchivePaint): boolean {
  const layer = sourceChild(page, "Content")?.children[0], path = layer?.children[0];
  if (layer?.attributes.get("Type")?.value !== "Background" || path?.localName !== "PathObject"
    || path.attributes.get("Fill")?.value !== "true" || path.attributes.get("Stroke")?.value !== "false"
    || layer.attributes.has("DrawParam") || path.attributes.has("DrawParam") || (path.attributes.get("Visible")?.value ?? "true") !== "true"
    || (path.attributes.get("Alpha")?.value ?? "255") !== "255" || path.children.length !== 2) return false;
  const fill = sourceChild(path, "FillColor"), commands = sourceChild(path, "AbbreviatedData")?.text.trim().split(/\s+/u);
  if (fill?.attributes.size !== 1 || fill.attributes.get("Value")?.value !== effect.color!.join(" ") || !commands) return false;
  const { x, y, width: w, height: h } = effect.boundary;
  const box = parseSourceBoundary(path.attributes.get("Boundary")?.value ?? "");
  const matrix = (path.attributes.get("CTM")?.value ?? "1 0 0 1 0 0").trim().split(/\s+/u).map(Number);
  return box.width >= w && box.height >= h && matrix.length === 6 && matrix.slice(0, 4).join(" ") === "1 0 0 1"
    && box.x + matrix[4]! === x && box.y + matrix[5]! === y
    && commands.join(" ") === ["M", 0, 0, "L", w, 0, "L", w, h, "L", 0, h, "C"].join(" ");
}

/** @param plan - Candidate. @param node - Producer extension. @returns True for a fully handled background. */
export function projectBackground(plan: StaticPlan, node: SourceElement): boolean {
  const color = solidColor(node);
  if (!color) return false;
  for (const { path } of plan.base.pages) {
    const page = plan.base.xml.get(path)!.root;
    const boundary = readSourcePageArea(plan.base, path)?.physicalBox;
    if (!boundary || sourceChild(page, "Template")) throw new Error("无法确认背景与模板的绘制关系。");
    const effect = { position: "before" as const, color, boundary };
    if (!alreadyPainted(page, effect)) paintExtension(plan, path, page, [effect]);
  }
  return true;
}
