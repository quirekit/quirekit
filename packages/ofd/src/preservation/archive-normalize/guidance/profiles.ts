import { profileMatches } from "../../archive-check/guidance/resources";
import { escapeAnnotationText as escape } from "../../structure/annotations/write";
import { editSourceAttribute } from "../../xml/edits";
import { sourceChildren } from "../../xml/parse";
import type { OFDArchiveProjection } from "../types";
import type { StaticPlan } from "../static-content/types";
import { editsFor } from "../static-content/xml";

/**
 * Device component counts alone never identify a color calibration. Only a profile selected by
 * the source owner can supply the missing behavior, and existing references stay authoritative.
 * @param plan - Normalized current document and its reachable resources.
 * @param resolve - Source-specific ICC provider.
 */
export function supplyProfiles(plan: StaticPlan, resolve: NonNullable<OFDArchiveProjection["resolveColorProfile"]>): void {
  const clause = "6.3.1 c";
  const files = new Set(plan.graph.parts.get(plan.documentPath)?.references.flatMap(edge =>
    edge.kind === "资源" && edge.target ? [edge.target] : []));
  for (const path of files) {
    const root = plan.graph.parts.get(path)?.root;
    if (!root || root.localName !== "Res") continue;
    for (const group of sourceChildren(root, "ColorSpaces")) for (const space of sourceChildren(group, "ColorSpace")) {
      const id = space.attributes.get("ID")?.value, type = space.attributes.get("Type")?.value;
      if (space.attributes.has("Profile") || !id || !/^\d+$/u.test(id)
        || !(type === "GRAY" || type === "RGB" || type === "CMYK")) continue;
      try {
        const bytes = resolve({ path, type, id });
        if (!bytes) continue;
        const profile = Uint8Array.from(bytes);
        if (!profileMatches(profile, type)) throw new Error("ICC 头部、索引或颜色模型不匹配。");
        let file = path + "." + id + ".icc";
        let counter = 0;
        while (plan.base.entries.has(file) || plan.writes.has(file)) file = path + "." + id + "-" + ++counter + ".icc";
        plan.writes.set(file, profile);
        editSourceAttribute(space, "Profile", "/" + escape(file), editsFor(plan, path));
        plan.changes.push({ path, clause, message: "已嵌入来源方为颜色空间 " + id + " 指定的 ICC 配置。" });
      } catch (error) {
        plan.blockers.push({ path, clause, message: error instanceof Error ? error.message : "未能读取来源方的 ICC 配置。" });
      }
    }
  }
}
