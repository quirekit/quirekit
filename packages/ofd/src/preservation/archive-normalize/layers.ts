import { editSourceAttribute } from "../xml/edits";
import { sourceChild, sourceChildren } from "../xml/parse";
import type { SourceElement } from "../xml/types";
import type { ArchivePartEdits } from "./types";

/**
 * Layer@Name is a producer extension outside CT_Layer. Preserve the name-to-ID
 * correspondence in the report, using unique display names, not invented OFD attributes.
 * @param page - Physical or template page.
 * @param part - Original-offset change log.
 */
export function normalizePageLayers(page: SourceElement, part: ArchivePartEdits): void {
  const content = sourceChild(page, "Content");
  if (!content) return;
  const names = new Set<string>();
  for (const layer of sourceChildren(content, "Layer")) {
    const name = layer.attributes.get("Name");
    if (name) {
      const id = layer.attributes.get("ID")?.value;
      const stem = name.value.trim() || "图层";
      let label = stem;
      for (let i = 2; names.has(label); i++) label = stem + " (" + i + ")";
      names.add(label);
      editSourceAttribute(layer, "Name", undefined, part.edits);
      part.changes.push({ clause: "6.2.3 d", path: part.path, message: "图层 " + id + " 记录为“" + label + "”，按附录 A 移除私有名称属性。" });
    }
    // CT_PageBlock adds no coordinate transform. Strip only neutral nested wrappers.
    // Keeping the outer block retains its own identity and all original paint positions.
    const pending = [...sourceChildren(layer, "PageBlock")];
    for (const parent of pending) for (const block of sourceChildren(parent, "PageBlock")) {
      pending.push(block);
      if (block.text.trim() || [...block.attributes.keys()].some(name => name !== "ID")) continue;
      part.edits.push({ start: block.outerStart, end: block.contentAt, value: "" });
      if (!block.selfClosing) part.edits.push({ start: block.closeAt, end: block.outerEnd, value: "" });
      part.changes.push({ clause: "6.2.3 e", path: part.path, message: "展开无独立绘制属性的嵌套页面块，保持图元顺序。" });
    }
  }
}
