import { ofdNamespace, sourceChildren } from "../../xml/parse";
import type { SourceElement } from "../../xml/types";
import type { StaticPlan } from "../static-content/types";
import { editsFor } from "../static-content/xml";
import { resolveSourceLocation } from "../../archive";
import type { OFDArchiveProjection } from "../types";
import { projectBackground } from "./background";
import { paintExtension } from "./paint";
import type { OFDArchivePaint } from "./types";

/**
 * Recognize the standalone ICV token only. Any target, payload, presentation property
 * or additional instruction makes the effect uncertain and requires a separate check.
 * @param node - A standard Extension record.
 * @returns Whether this record carries just a document-level integrity marker.
 */
function isIntegrityMarker(node: SourceElement): boolean {
  const [property] = sourceChildren(node, "Property");
  return !!property && node.children.length === 1 && !node.text.trim()
    && [...node.attributes.keys()].every(name => name === "Date" || name === "AppName")
    && property.attributes.size === 2 && property.attributes.get("Name")?.value === "ICV"
    && /^[a-f\d]{32}_\d+$/iu.test(property.attributes.get("Type")?.value ?? "")
    && !property.text.trim() && !property.children.length;
}

/**
 * Remove the extension index after projecting known effects. Dereference the
 * index first, then let normal reachability retain files still needed by standard content.
 * @param plan - One independent projection over the original member graph.
 * @param resolver - Host decoder returning native static effects only.
 */
export function retireExtensions(plan: StaticPlan, resolver: OFDArchiveProjection["resolveExtension"]): void {
  const { base, graph, documentPath } = plan;
  const links = sourceChildren(base.xml.get(documentPath)!.root, "Extensions");
  if (!links.length) return;
  const part = graph.parts.get(documentPath)?.references.find(edge => edge.part === "Extensions")?.target;
  const root = part && graph.parts.get(part)?.root;
  if (links.length !== 1 || !root || root.localName !== "Extensions" || root.text.trim()) {
    throw new Error("扩展索引缺失或不唯一，无法判定输出效果。");
  }

  // Check numeric identity across pages, layers, templates, resources and annotations, including
  // targets that never enter the editable object model. A missing part is not proof of absence.
  const ids = new Map<number, { path: string; node: SourceElement } | undefined>();
  const pages = new Map(base.pages.map(page => [page.path, page]));
  const xml = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(base.entries.get(part!));
  const pendingEffects = new Map<SourceElement, { path: string; effects: OFDArchivePaint[] }>();
  let background = false, projected = 0;
  for (const path of graph.reachability.structural) {
    const owner = graph.parts.get(path)?.root;
    if (!owner || owner === root) continue;
    const pending = [owner];
    for (const node of pending) {
      const value = node.attributes.get("ID")?.value;
      if (value) ids.set(Number(value), ids.has(Number(value)) ? undefined : { path, node });
      for (const child of node.children) pending.push(child);
    }
  }
  for (const node of root.children) {
    if (node.namespace === ofdNamespace && node.localName === "Extension" && isIntegrityMarker(node)) continue;
    if (node.namespace === ofdNamespace && node.localName === "Extension" && projectBackground(plan, node)) {
      if (background) throw new Error("文档背景声明重复。");
      background = true;
      projected++;
      continue;
    }
    const ref = node.attributes.get("RefId")?.value.trim();
    if (node.namespace !== ofdNamespace || node.localName !== "Extension" || !ref || !/^\d+$/u.test(ref)
      || !Number.isSafeInteger(Number(ref)) || Number(ref) <= 0) throw new Error("扩展信息缺少可确认的目标标识。");
    if (ids.has(Number(ref))) {
      const match = ids.get(Number(ref));
      if (match && resolver) {
        const target = match.node.localName, page = target === "Page"
          ? base.pages.find(item => item.id === ref && match.node.parent?.localName === "Pages") : pages.get(match.path);
        const direct = target === "Page" || (target === "Layer" && match.node.parent?.localName === "Content")
          || (["TextObject", "ImageObject", "PathObject", "CompositeObject", "PageBlock"].includes(target)
            && inLayer(match.node));
        if (page && direct) {
          const data = sourceChildren(node, "ExtendData").map(item => {
            const local = base.entries.get(resolveSourceLocation(part!, item.text.trim()));
            if (!local) throw new Error("扩展数据缺失。");
            return Uint8Array.from(local);
          });
          const effects = resolver({ application: node.attributes.get("AppName")?.value ?? "", refId: ref, target,
            pagePath: page.path, xml: xml.slice(node.outerStart, node.outerEnd), data });
          if (effects?.length) {
            const owner = target === "Page" ? base.xml.get(page.path)!.root : match.node;
            const pending = pendingEffects.get(owner) ?? { path: page.path, effects: [] };
            for (const effect of effects) pending.effects.push(effect);
            pendingEffects.set(owner, pending);
            projected++;
            continue;
          }
        }
      }
      plan.blockers.push({ clause: "6.2.2 e、6.12", path: part!,
        message: `扩展引用对象 ${ref}，须先核实并固化其显示或打印效果。` });
      return;
    }
  }
  // A self-closing Content can be opened only once. Keep all effects on a target in producer order.
  for (const [owner, { path, effects }] of pendingEffects) {
    if (background && owner.localName === "Page") throw new Error("不能确定扩展背景和页面绘制的叠放顺序。");
    paintExtension(plan, path, owner, effects);
  }
  const link = links[0]!;
  editsFor(plan, documentPath).push({ start: link.outerStart, end: link.outerEnd, value: "" });
  plan.changes.push({ clause: "6.2.2 e、6.12", path: documentPath, message: projected ? "已固化 " + projected + " 项扩展效果并移除扩展信息。" : "移除无显示或打印目标的扩展信息。" });
}

/** @param node - Candidate extension owner. @returns Whether a standard page layer directly defines its coordinate space. */
function inLayer(node: SourceElement): boolean {
  let owner = node.parent;
  while (owner?.localName === "PageBlock" && owner.namespace === ofdNamespace) owner = owner.parent;
  return owner?.localName === "Layer" && owner.parent?.localName === "Content";
}
