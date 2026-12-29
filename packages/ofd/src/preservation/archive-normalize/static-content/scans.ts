import { parseSourceBoundary } from "../../model/boundary";
import { readSourcePageArea } from "../../page/read";
import { editSourceAttribute } from "../../xml/edits";
import { sourceChild, sourceChildren } from "../../xml/parse";
import type { StaticPlan } from "./types";
import { allocate, editsFor } from "./xml";

/**
 * An initial full-paper raster can become Background in place. Preserve
 * the original drawing, its transform, all later body layers and the order of every object.
 * @param plan - Static projection over the original physical page tree.
 */
export function placePageScans(plan: StaticPlan): void {
  for (const { path } of plan.base.pages) {
    const root = plan.base.xml.get(path)!.root;
    const content = sourceChild(root, "Content");
    if (!content || sourceChildren(root, "Template").length) continue;
    const layers = sourceChildren(content, "Layer");
    const first = layers[0];
    if (!first || first.children[0]?.localName !== "ImageObject" || layers.some(layer => (layer.attributes.get("Type")?.value ?? "Body") !== "Body")) continue;
    // A layer can contain any number of image objects. Only its first painting can
    // be lifted to the background without changing the relative drawing order.
    const image = sourceChildren(first, "ImageObject")[0];
    const boundary = image?.attributes.get("Boundary")?.value;
    if (!image || !boundary || sourceChild(image, "Clips")) continue;
    const paper = readSourcePageArea(plan.base, path)?.physicalBox;
    // Boundary clips the image. CTM separately maps its unit square. Both must
    // cover the paper, even when a producer rounds the frame outwards.
    const frame = parseSourceBoundary(boundary);
    if (!paper || frame.x !== paper.x || frame.y !== paper.y || frame.width < paper.width || frame.height < paper.height) continue;
    const matrix = image.attributes.get("CTM")?.value.trim().split(/\s+/u).map(Number);
    if (!matrix || matrix.length !== 6 || !matrix.every(Number.isFinite)
      || matrix[0]! < paper.width || matrix[3]! < paper.height
      || matrix[1] !== 0 || matrix[2] !== 0 || matrix[4] !== 0 || matrix[5] !== 0) continue;
    const edits = editsFor(plan, path);
    if (first.children.length > 1) {
      // Keep the original ID on Body, including its name and references. Preserve the namespace
      // and inherited drawing parameters of the first painting in its new background layer.
      if (first.children.slice(1).some(node => !["TextObject", "PathObject"].includes(node.localName))
        || [...first.attributes].some(([name]) => !["ID", "Type", "Name", "DrawParam"].includes(name))) continue;
      const draw = first.attributes.get("DrawParam")?.value;
      if (draw !== undefined && !/^\d+$/u.test(draw)) continue;
      const param = draw ? ` DrawParam="${draw}"` : "";
      const id = first.attributes.get("ID");
      if (!id) continue;
      editSourceAttribute(first, "ID", String(allocate(plan)), edits);
      editSourceAttribute(first, "Name", undefined, edits);
      const name = first.attributes.get("Name");
      const label = name ? " " + plan.base.xml.get(path)!.text.slice(name.outerStart, name.outerEnd) : "";
      if (!/^\d+$/u.test(id.value)) throw new Error("图层标识无效。");
      edits.push({ start: image.outerEnd, end: image.outerEnd,
        value: `</${first.name}><${first.name} ID="${id.value}" Type="Body"${param}${label}>` });
    }
    editSourceAttribute(first, "Type", "Background", edits);
    plan.changes.push({ clause: "6.2.4 b", path, message: "将首个整页图像设为背景，保持其余正文图层、图像数据和绘制顺序。" });
  }
}
