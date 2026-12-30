import { explicitPaint } from "../../archive-check/guidance/paint";
import { inspectArchiveParts } from "../../archive-check/references";
import type { SourceBase } from "../../model/types";
import { applySourceEdits, editSourceAttribute } from "../../xml/edits";
import { ofdNamespace, parseSourceXml, sourceChild, sourceChildren } from "../../xml/parse";
import type { SourceElement } from "../../xml/types";
import { createStaticPlan, highestId } from "../static-content/project";
import type { StaticPlan } from "../static-content/types";
import { allocate, editsFor, insertLocation } from "../static-content/xml";
import type { OFDArchiveProjection, OFDArchiveStructureBlocker, OFDArchiveStructureChange } from "../types";
import { groupTextLines } from "./lines";
import { supplyProfiles } from "./profiles";
import { placeLocalAssets } from "./assets";

const encoder = new TextEncoder();

/**
 * Re-resolve stable object keys after each XML rewrite. Mandatory archive rules still apply
 * to these nodes, but optional paint sharing must leave their direct bindings intact.
 * @param base - The XML snapshot being changed.
 * @param projection - Object identities collected when reading editor tags.
 * @returns Bound drawings belonging to this snapshot.
 */
export function boundPaintElements(base: SourceBase, projection?: OFDArchiveProjection): ReadonlySet<SourceElement> {
  const nodes = new Set<SourceElement>();
  for (const key of projection?.boundPaint ?? []) {
    const target = base.objects.get(key);
    if (target) nodes.add(target.element);
  }
  return nodes;
}

/** @param plan - One transaction for the current page tree.
 * @param common - Document common declarations.
 * @param bound - Drawings that must keep their direct styles.
 */
function sharePaint(plan: StaticPlan, common: SourceElement, bound: ReadonlySet<SourceElement>): void {
  const styles = new Map<string, { path: string; node: SourceElement }[]>();
  const pages = new Set(plan.base.pages.map(page => page.path));
  for (const reference of plan.graph.parts.get(plan.documentPath)!.references) {
    if (reference.kind === "模板页" && reference.target) pages.add(reference.target);
  }
  for (const path of pages) {
    const root = plan.graph.parts.get(path)?.root;
    const content = root && sourceChild(root, "Content");
    if (!content) continue;
    for (const layer of sourceChildren(content, "Layer")) for (const node of layer.children) {
      if (bound.has(node)) continue;
      const style = explicitPaint(node);
      if (!style || node.namespace !== ofdNamespace) continue;
      const uses = styles.get(style.definition) ?? [];
      uses.push({ path, node });
      styles.set(style.definition, uses);
    }
  }
  const params: string[] = [];
  for (const [definition, uses] of styles) {
    if (uses.length < 2 || !Number.isSafeInteger(plan.maximum) || plan.maximum >= 4294967295) continue;
    const id = allocate(plan);
    params.push('<ofd:DrawParam ID="' + id + '"' + definition);
    for (const { path, node } of uses) {
      const style = explicitPaint(node)!, edits = editsFor(plan, path);
      editSourceAttribute(node, "DrawParam", String(id), edits);
      // Some readers consult the object defaults before inherited line attributes. Keep the
      // explicit equal values as permitted by GB/T 33190 8.2, while sharing the parameter.
      for (const field of style.children) edits.push({ start: field.outerStart, end: field.outerEnd, value: "" });
    }
  }
  if (!params.length) return;
  const folder = plan.documentPath.slice(0, plan.documentPath.lastIndexOf("/") + 1);
  let path = folder + "ArchivePaint.xml", suffix = 0;
  while (plan.base.entries.has(path) || plan.writes.has(path)) path = folder + "ArchivePaint-" + ++suffix + ".xml";
  plan.writes.set(path, encoder.encode('<ofd:Res xmlns:ofd="' + ofdNamespace + '" BaseLoc="."><ofd:DrawParams>' +
    params.join("") + "</ofd:DrawParams></ofd:Res>"));
  editsFor(plan, plan.documentPath).push(insertLocation(common, ["TemplatePage", "DefaultCS"], "DocumentRes", path));
  plan.changes.push({ path, clause: "6.4、6.6 e", message: "登记 " + params.length + " 组重复的简单颜色和线型，图元引用相同的绘制参数。" });
}

/**
 * Use the final page tree, including projected appearances, to decide which properties can be shared.
 * @param base - Independently reopened structurally normalized candidate.
 * @param changes - Conversion evidence.
 * @param projection - Optional approved source data from the archival host.
 * @param blockers - Mismatches in host-supplied data that prevent delivery.
 * @returns Changed and newly registered resource and page files.
 */
export function organizeAppearance(base: SourceBase, changes: OFDArchiveStructureChange[],
  projection: OFDArchiveProjection, blockers: OFDArchiveStructureBlocker[]) {
  const plan = createStaticPlan(base, inspectArchiveParts(base));
  const common = sourceChild(base.xml.get(plan.documentPath)!.root, "CommonData")!;
  if (projection.resolveColorProfile) {
    supplyProfiles(plan, projection.resolveColorProfile);
    blockers.push(...plan.blockers);
    if (plan.blockers.length) return new Map<string, Uint8Array>();
  }
  placeLocalAssets(plan, common);
  const maximum = sourceChild(common, "MaxUnitID")!;
  plan.maximum = highestId(plan.graph, Number(maximum.text));
  const bound = boundPaintElements(base, projection);
  groupTextLines(plan, bound);
  sharePaint(plan, common, bound);
  if (plan.maximum > Number(maximum.text)) {
    editsFor(plan, plan.documentPath).push({ start: maximum.contentAt, end: maximum.closeAt, value: String(plan.maximum) });
  }
  for (const [path, edits] of plan.edits) {
    const xml = base.xml.get(path) ?? parseSourceXml(base.entries.get(path)!, path);
    plan.writes.set(path, encoder.encode(applySourceEdits(xml.text, edits)));
  }
  changes.push(...plan.changes);
  return plan.writes;
}
