import { resolveSourceLocation } from "../../archive";
import { localAssets } from "../../archive-check/guidance/resources";
import { applySourceEdits } from "../../xml/edits";
import { parseSourceXml, sourceChildren } from "../../xml/parse";
import type { SourceEdit, SourceElement } from "../../xml/types";
import { editsFor, insertLocation } from "../static-content/xml";
import type { StaticPlan } from "../static-content/types";

/** @param node - Source declaration. @returns Removal relative to the original document. */
function remove(node: SourceElement): SourceEdit {
  return { start: node.outerStart, end: node.outerEnd, value: "" };
}

/**
 * Partition a mixed Res into siblings in its own directory. Keeping the lexical wrapper preserves
 * namespaces and BaseLoc. A wholly page-local file only needs a new reference.
 * @param plan - Current normalized document, with links and signature appearances already materialized.
 * @param common - CommonData of the owning document.
 */
export function placeLocalAssets(plan: StaticPlan, common: SourceElement): void {
  const { base, graph, documentPath } = plan;
  const owners = localAssets(base, graph.parts, graph.reachability.structural);
  if (!owners.size) return;
  for (const ref of sourceChildren(common, "DocumentRes")) {
    const path = resolveSourceLocation(documentPath, ref.text.trim());
    const bytes = base.entries.get(path);
    if (!bytes) continue;
    const { root, text } = base.xml.get(path) ?? parseSourceXml(bytes, path);
    const assigned = new Map<SourceElement, string>();
    for (const group of root.children) for (const node of group.children) {
      const image = node.localName === "CompositeGraphicUnit" || (node.localName === "MultiMedia" && node.attributes.get("Type")?.value === "Image");
      const page = image && owners.get(Number(node.attributes.get("ID")?.value));
      assigned.set(node, page || documentPath);
    }
    const targets = new Set(assigned.values());
    if (!targets.size || (targets.size === 1 && targets.has(documentPath))) continue;
    // A resource is defined once. The document and its page reference that same index so
    // readers resolving only CommonData still have the declarations required by 6.2.6 a.
    if (targets.size > 1 && !targets.has(documentPath)) editsFor(plan, documentPath).push(remove(ref));
    let index = 0;
    for (const target of targets) {
      let file = path;
      if (targets.size > 1) {
        const edits: SourceEdit[] = [];
        for (const group of root.children) {
          const outside = group.children.filter(node => assigned.get(node) !== target);
          if (outside.length === group.children.length) edits.push(remove(group));
          else for (const node of outside) edits.push(remove(node));
        }
        if (target !== documentPath) {
          do { file = path + ".page-" + ++index + ".xml"; } while (base.entries.has(file) || plan.writes.has(file));
        }
        plan.writes.set(file, new TextEncoder().encode(applySourceEdits(text, edits)));
      }
      if (target === documentPath) continue;
      if (file !== path) {
        editsFor(plan, documentPath).push(insertLocation(common, ["TemplatePage", "DefaultCS"], "DocumentRes", file));
      }
      const page = base.xml.get(target)!.root;
      editsFor(plan, target).push(insertLocation(page, ["Area", "Content", "Actions"], "PageRes", file));
      plan.changes.push({ path: target, clause: "6.5 a、6.8", message: "仅由本页多次使用的图像或矢量图已登记为页资源，保留原始标识及文件位置。" });
    }
  }
}
