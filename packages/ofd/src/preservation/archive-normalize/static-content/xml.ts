import { ofdNamespace } from "../../xml/parse";
import type { SourceElement, SourceEdit } from "../../xml/types";
import { escapeAnnotationText as escape } from "../../structure/annotations/write";
import type { StaticPlan } from "./types";

/** @param plan - Current projection. @param path - Owning part. @returns Its shared lexical edit list. */
export function editsFor(plan: StaticPlan, path: string): SourceEdit[] {
  let edits = plan.edits.get(path);
  if (!edits) plan.edits.set(path, edits = []);
  return edits;
}

/** @param plan - Current projection. @returns Next document-unique ST_ID. */
export function allocate(plan: StaticPlan): number {
  if (!Number.isSafeInteger(plan.maximum) || plan.maximum >= 4294967295) throw new Error("文档标识已用尽。");
  return ++plan.maximum;
}

/** @param node - XML container. @param value - Qualified, escaped child markup. @returns One trailing insertion. */
export function append(node: SourceElement, value: string): SourceEdit {
  return node.selfClosing
    ? { start: node.insertAt, end: node.contentAt, value: `>${value}</${node.name}>` }
    : { start: node.closeAt, end: node.closeAt, value };
}

/** @param fields - Plain signing or destination facts. @returns Escaped parameter children. */
export function parameters(fields: Readonly<Record<string, string>>): string {
  return Object.entries(fields).map(([name, value]) =>
    `<ofd:Parameter xmlns:ofd="${ofdNamespace}" Name="${escape(name)}">${escape(value)}</ofd:Parameter>`).join("");
}

/**
 * Adds one static annotation. Boundary is in page millimetres, content is local to it.
 * @param plan - Candidate projection.
 * @param page - Target page ID.
 * @param type - Standard annotation type.
 * @param date - Annotation date.
 * @param box - Page-space boundary.
 * @param facts - Inert names and values.
 * @param content - Local XML appearance.
 */
export function addAnnotation(plan: StaticPlan, page: string, type: "Stamp" | "Link", date: string, box: string,
  facts: Readonly<Record<string, string>>, content = ""): void {
  const list = plan.additions.get(page) ?? [];
  list.push(`<ofd:Annot xmlns:ofd="${ofdNamespace}" ID="${allocate(plan)}" Type="${type}" Creator="QuireKit" LastModDate="${date}"` +
    ` ReadOnly="true" NoZoom="true" NoRotate="true"><ofd:Parameters>${parameters(facts)}</ofd:Parameters>` +
    `<ofd:Appearance Boundary="${escape(box)}">${content}</ofd:Appearance></ofd:Annot>`);
  plan.additions.set(page, list);
}

/** @param plan - Candidate projection. @param stem - Relative name under the document. @returns Fresh file path. */
export function newPath(plan: StaticPlan, stem: string): string {
  const directory = plan.documentPath.slice(0, plan.documentPath.lastIndexOf("/") + 1);
  const path = directory + stem;
  if (plan.base.entries.has(path) || plan.writes.has(path)) throw new Error(`归档资源路径被占用：${path}。`);
  return path;
}

/** @param parent - Document or CommonData. @param following - Later schema siblings.
 * @param name - Element local name. @param path - Member path. @returns Schema-ordered reference edit.
 */
export function insertLocation(parent: SourceElement, following: readonly string[], name: string, path: string): SourceEdit {
  const at = parent.children.find(child => following.includes(child.localName))?.outerStart ?? parent.closeAt;
  return { start: at, end: at, value: `<ofd:${name} xmlns:ofd="${ofdNamespace}">/${escape(path)}</ofd:${name}>` };
}
