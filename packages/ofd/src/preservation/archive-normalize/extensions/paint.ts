import { validateOFDPath } from "../../../validation/path";
import { formatOFDBox, formatOFDNumber, formatOFDPath } from "../../../writer/format";
import { inspectArchiveRaster, rasterSignature } from "../../archive-check/raster/inspect";
import { copySourceBoundary } from "../../model/boundary";
import { ofdNamespace, sourceChild } from "../../xml/parse";
import type { SourceElement } from "../../xml/types";
import type { StaticPlan } from "../static-content/types";
import { allocate, append, editsFor, insertLocation, newPath } from "../static-content/xml";
import type { OFDArchivePaint } from "./types";

/** @param n - Color or opacity component. @returns Whether it is an OFD byte. */
function byte(n: number): boolean {
  return Number.isInteger(n) && n >= 0 && n <= 255;
}

/** @param plan - Independent candidate. @param pixels - Local static resource. @returns Allocated media ID. */
function createImage(plan: StaticPlan, pixels: Uint8Array): number {
  const data = Uint8Array.from(pixels), format = rasterSignature(data), evidence = inspectArchiveRaster(data);
  if (evidence.format.status !== "pass" || evidence.customData.status !== "pass") throw new Error("扩展图像未通过归档核对。");
  const id = allocate(plan), file = "Paint-" + id + (format === "PNG" ? ".png" : ".jpg");
  const path = newPath(plan, "Paint-" + id + ".xml");
  plan.writes.set(newPath(plan, "ArchiveRes/" + file), data);
  plan.writes.set(path, new TextEncoder().encode('<ofd:Res xmlns:ofd="' + ofdNamespace + '" BaseLoc="ArchiveRes">' +
    '<ofd:MultiMedias><ofd:MultiMedia ID="' + id + '" Type="Image" Format="' + format + '"><ofd:MediaFile>' +
    file + "</ofd:MediaFile></ofd:MultiMedia></ofd:MultiMedias></ofd:Res>"));
  const common = sourceChild(plan.base.xml.get(plan.documentPath)!.root, "CommonData")!;
  editsFor(plan, plan.documentPath).push(insertLocation(common, ["TemplatePage", "DefaultCS"], "DocumentRes", path));
  return id;
}

/** @param plan - Candidate. @param effect - Host or built-in static effect. @returns Safe native drawing markup. */
function drawing(plan: StaticPlan, effect: OFDArchivePaint): string {
  const bounds = copySourceBoundary(effect.boundary), alpha = effect.alpha ?? 255;
  const [w, h] = [formatOFDNumber(bounds.width), formatOFDNumber(bounds.height)];
  if (!byte(alpha) || w === "0" || h === "0" || !!effect.image === !!effect.color) throw new Error("扩展绘制参数不完整。");
  let path = "M 0 0 L " + w + " 0 L " + w + " " + h + " L 0 " + h + " C";
  if (effect.commands) {
    const issues: Parameters<typeof validateOFDPath>[3] = [];
    validateOFDPath(effect.commands, 0, 0, issues);
    if (issues.length || !effect.color || effect.commands.at(-1)?.type !== "close") throw new Error("扩展需提供闭合的有效矢量路径。");
    path = formatOFDPath(effect.commands);
  }
  const objectId = allocate(plan);
  if (effect.image) plan.extensionImageIds.add(String(objectId));
  const attributes = ' xmlns:ofd="' + ofdNamespace + '" ID="' + objectId + '" Boundary="' + formatOFDBox(bounds) + '" Alpha="' + alpha + '"';
  if (effect.image) return "<ofd:ImageObject" + attributes + ' ResourceID="' + createImage(plan, effect.image)
    + '" CTM="' + w + " 0 0 " + h + ' 0 0"/>';
  const common = sourceChild(plan.base.xml.get(plan.documentPath)!.root, "CommonData")!;
  if (sourceChild(common, "DefaultCS")) throw new Error("扩展 RGB 颜色不能套用文档自定义的默认颜色空间。");
  const color = Array.from(effect.color!);
  if (color.length !== 3 || !color.every(byte)) throw new Error("扩展颜色无效。");
  return "<ofd:PathObject" + attributes + ' Stroke="false" Fill="true"><ofd:FillColor Value="' + color.join(" ") +
    '"/><ofd:AbbreviatedData>' + path + "</ofd:AbbreviatedData></ofd:PathObject>";
}

/**
 * Persist a producer's display and print effect without copying any private markup. Keep drawing order
 * within an existing layer for objects. Page-level effects get separate standard layers.
 * @param plan - Candidate.
 * @param path - Physical page.
 * @param node - Physical page root, layer or direct drawing.
 * @param effects - Ordered, static effects for that target.
 */
export function paintExtension(plan: StaticPlan, path: string, node: SourceElement, effects: readonly OFDArchivePaint[]): void {
  if (!effects.length || effects.some(effect => !["before", "after"].includes(effect.position))) throw new Error("缺少扩展绘制顺序。");
  const edits = editsFor(plan, path), page = node.localName === "Page";
  const content = page && sourceChild(node, "Content");
  let missing = "";
  for (const position of ["before", "after"]) {
    const before = position === "before";
    let value = effects.filter(effect => effect.position === position).map(effect => drawing(plan, effect)).join("");
    if (!value) continue;
    if (page || node.localName === "Layer") {
      const type = page ? (before ? "Background" : "Foreground") : (node.attributes.get("Type")?.value ?? "Body");
      if (!["Body", "Background", "Foreground"].includes(type)) throw new Error("扩展目标的图层类型无效。");
      value = '<ofd:Layer xmlns:ofd="' + ofdNamespace + '" ID="' + allocate(plan) + '" Type="' + type + '">' + value + "</ofd:Layer>";
    }
    if (page && (!content || content.selfClosing)) {
      missing += value;
      continue;
    }
    const at = content ? (before ? content.contentAt : content.closeAt) : (before ? node.outerStart : node.outerEnd);
    edits.push({ start: at, end: at, value });
  }
  if (missing) {
    if (content) edits.push(append(content, missing));
    else {
      const actions = sourceChild(node, "Actions");
      const value = '<ofd:Content xmlns:ofd="' + ofdNamespace + '">' + missing + "</ofd:Content>";
      edits.push(actions ? { start: actions.outerStart, end: actions.outerStart, value } : append(node, value));
    }
  }
}
