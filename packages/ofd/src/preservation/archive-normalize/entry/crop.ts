import { OFDSourceError } from "../../error";
import { parseSourceBoundary, sameSourceBoundary } from "../../model/boundary";
import { ofdNamespace, sourceChildren } from "../../xml/parse";
import type { SourceElement } from "../../xml/types";
import type { StaticPlan } from "../static-content/types";
import { editsFor } from "../static-content/xml";

/**
 * Removes a producer's extra rectangle before standard area inheritance is computed.
 * @param plan - Projection over the original document, page and template offsets.
 */
export function projectRedundantCrops(plan: StaticPlan): void {
  for (const path of plan.graph.reachability.structural) {
    const root = plan.graph.parts.get(path)?.root;
    if (!root || root.namespace !== ofdNamespace) continue;
    const areas = root.localName === "Page" ? sourceChildren(root, "Area") : path === plan.documentPath
      ? sourceChildren(root, "CommonData").flatMap(common => sourceChildren(common, "PageArea")) : [];
    for (const area of areas) {
      const crops = sourceChildren(area, "CropBox");
      if (!crops.length) continue;
      const crop = crops[0]!;
      // A missing or different application box leaves the producer's clipping intent uncertain.
      // Never widen the effective page or silently drop a non-geometric extension.
      if (areas.length !== 1 || crops.length !== 1 || !duplicatesBothBoxes(area, crop)) {
        plan.blockers.push({ clause: "6.2.3 a", path, message: "无法确认 CropBox 与物理区域、应用区域完全相同。" });
        continue;
      }
      editsFor(plan, path).push({ start: crop.outerStart, end: crop.outerEnd, value: "" });
      plan.changes.push({ clause: "6.2.3 a", path, message: "省略与物理区域和应用区域完全重合的非标准 CropBox。" });
    }
  }
}

/**
 * @param area - Page, template or document area.
 * @param crop - Single producer-specific declaration in the OFD namespace.
 * @returns Whether the extra rectangle duplicates both explicit standard boxes without rounding.
 */
function duplicatesBothBoxes(area: SourceElement, crop: SourceElement): boolean {
  if (crop.children.length || [...crop.attributes.keys()].some(key => key !== "xmlns" && !key.startsWith("xmlns:"))) return false;
  try {
    const value = parseSourceBoundary(crop.text);
    return ["PhysicalBox", "ApplicationBox"].every(name => {
      const boxes = sourceChildren(area, name);
      return boxes.length === 1 && !boxes[0]!.children.length && sameSourceBoundary(value, parseSourceBoundary(boxes[0]!.text));
    });
  } catch (error) {
    if (!(error instanceof OFDSourceError)) throw error;
    return false;
  }
}
