import { parseSourceBoundary } from "../../model/boundary";
import { ofdNamespace, sourceChild, sourceChildren } from "../../xml/parse";
import { createArchiveGotoResolver } from "../targets";
import { addAnnotation, editsFor } from "./xml";
import type { StaticPlan } from "./types";

const drawings = new Set(["PathObject", "ImageObject", "TextObject", "CompositeObject", "VideoObject"]);
const destinationAttributes = new Set(["PageID", "Type", "Left", "Top", "Right", "Bottom", "Zoom"]);

/**
 * GB/T 33190 table 61 models a Link as a static appearance and parameter bag. Record the
 * validated destination on that annotation without adding a new drawing action.
 * @param plan - Saved page graph and derived annotations.
 */
export function projectLinks(plan: StaticPlan): void {
  const { base, documentPath } = plan;
  const resolve = createArchiveGotoResolver(base.xml.get(documentPath)!.root, base.pages);
  const date = new Date().toISOString().slice(0, 10);
  for (const page of base.pages) {
    const root = base.xml.get(page.path)!.root;
    const content = sourceChild(root, "Content");
    if (!content) continue;
    const pending = sourceChildren(content, "Layer");
    for (let index = 0; index < pending.length; index++) {
      for (const owner of pending[index]!.children) {
        if (owner.namespace !== ofdNamespace) continue;
        if (owner.localName === "PageBlock") pending.push(owner);
        if (!drawings.has(owner.localName)) continue;
        const group = sourceChild(owner, "Actions");
        if (!group || group.text.trim()) continue;
        const moved = [];
        for (const action of sourceChildren(group, "Action")) {
          const effect = sourceChild(action, "Goto");
          if (!effect || action.children.length !== 1 || action.text.trim() || action.attributes.get("Event")?.value !== "CLICK"
            || resolve(effect) !== "present") continue;
          const dest = effect.children[0]!;
          const boundary = owner.attributes.get("Boundary")?.value;
          if (!boundary || dest.children.length || dest.text.trim()) continue;
          parseSourceBoundary(boundary);
          const fields: Record<string, string> = {};
          if (dest.localName === "Dest") {
            if ([...dest.attributes.keys()].some(key => !destinationAttributes.has(key))) continue;
            fields["目标页面"] = dest.attributes.get("PageID")!.value;
            fields["目标位置"] = JSON.stringify(Object.fromEntries([...dest.attributes].map(([k, v]) => [k, v.value])));
          } else {
            fields["目标书签"] = dest.attributes.get("Name")!.value;
          }
          addAnnotation(plan, page.id, "Link", date, boundary, fields);
          moved.push(action);
        }
        if (!moved.length) continue;
        for (const item of moved.length === group.children.length ? [group] : moved) {
          editsFor(plan, page.path).push({ start: item.outerStart, end: item.outerEnd, value: "" });
        }
        plan.changes.push({ clause: "6.3.3 b", path: page.path, message: `已将 ${moved.length} 个图元内跳转转为静态链接注释。` });
      }
    }
  }
}
