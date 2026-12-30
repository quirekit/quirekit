import { decodeSourceText } from "../../text/codec";
import { ofdNamespace, sourceChild, sourceChildren } from "../../xml/parse";
import type { SourceElement } from "../../xml/types";
import type { StaticPlan } from "../static-content/types";
import { allocate, editsFor } from "../static-content/xml";

const simpleAttributes = new Set(["ID", "Boundary", "Font", "Size", "Weight", "Italic", "HScale", "Stroke", "Fill"]);

/** @param node - A direct layer child.
 * @returns Independent positioned codes, only for plain untransformed text without clipping dependencies.
 */
function plain(node: SourceElement) {
  if (node.localName !== "TextObject" || node.namespace !== ofdNamespace || !node.attributes.has("ID")
    || [...node.attributes.keys()].some(name => !simpleAttributes.has(name)) || node.text.trim()
    || !node.children.length || !node.attributes.has("Boundary") || !node.attributes.has("Font")) return;
  const size = Number(node.attributes.get("Size")?.value);
  if (!Number.isFinite(size) || size <= 0 || ["true", "1"].includes(node.attributes.get("Stroke")?.value ?? "")) return;
  const positions: { code: SourceElement; x: number; y: number; end: number }[] = [];
  for (const code of node.children) {
    if (code.localName !== "TextCode" || code.namespace !== ofdNamespace || code.children.length
      || [...code.attributes.keys()].some(name => !["X", "Y", "DeltaX"].includes(name))) return;
    const x = Number(code.attributes.get("X")?.value), y = Number(code.attributes.get("Y")?.value);
    const dx = code.attributes.get("DeltaX")?.value.trim().split(/\s+/u).map(Number) ?? [];
    if (!Number.isFinite(x) || !Number.isFinite(y) || dx.some(value => !Number.isFinite(value) || value < 0)
      || Array.from(decodeSourceText(code.text)).length !== dx.length + 1) return;
    positions.push({ code, x, y, end: dx.reduce((sum, advance) => sum + advance, x) });
  }
  const style = JSON.stringify([...node.attributes].filter(([key]) => key !== "ID").map(([key, attr]) => [key, attr.value]).sort());
  return { node, size, style, positions };
}

/**
 * Regroups plain text without splitting or absorbing a referenced drawing.
 * @param plan - Current package transaction.
 * @param path - Page entry.
 * @param layer - Single stacking context.
 * @param bound - Objects whose identity must survive normalization.
 */
function regroup(plan: StaticPlan, path: string, layer: SourceElement, bound: ReadonlySet<SourceElement>): void {
  const text = plan.base.xml.get(path)!.text;
  const runs = layer.children.map(node => bound.has(node) ? undefined : plain(node));
  for (let i = 0; i < runs.length; i++) {
    const run = runs[i];
    if (!run) continue;
    const { positions, size, node } = run;
    const first = positions[0]!;
    const rows = [0];
    for (let k = 1; k < positions.length; k++) if (positions[k]!.y !== positions[k - 1]!.y) rows.push(k);
    if (rows.length > 1) {
      // Slight baseline shifts can be superscripts. Only full line advances may create new objects.
      if (rows.slice(1).some(k => positions[k]!.y - positions[k - 1]!.y < size * 0.8)
        || plan.maximum + rows.length - 1 > 4294967295) continue;
      const id = node.attributes.get("ID")!;
      const separated = rows.map((start, row) => {
        const head = row === 0 ? text.slice(node.outerStart, node.contentAt)
          : text.slice(node.outerStart, id.start) + allocate(plan) + text.slice(id.end, node.contentAt);
        const last = (rows[row + 1] ?? positions.length) - 1;
        return head + text.slice(positions[start]!.code.outerStart, positions[last]!.code.outerEnd) + text.slice(node.closeAt, node.outerEnd);
      });
      editsFor(plan, path).push({ start: node.outerStart, end: node.outerEnd, value: separated.join("") });
    } else {
      // Identical frames are essential. Enlarging either clip could reveal previously hidden ink.
      let end = positions.at(-1)!.end, extra = "";
      while (true) {
        const next = runs[i + 1];
        if (!next || next.style !== run.style || next.node.name !== node.name
          || next.positions.some(p => p.y !== first.y) || next.positions[0]!.x <= end || next.positions[0]!.x - end > size * 1.25) break;
        extra += text.slice(next.node.contentAt, next.node.closeAt);
        editsFor(plan, path).push({ start: next.node.outerStart, end: next.node.outerEnd, value: "" });
        end = next.positions.at(-1)!.end;
        i++;
      }
      if (!extra) continue;
      editsFor(plan, path).push({ start: node.closeAt, end: node.closeAt, value: extra });
    }
    plan.changes.push({ clause: "6.6 a", path, message: "按显式基线整理同一层内的简单文字，保留各段的字形原点及步长。" });
  }
}

/**
 * Groups neighboring runs only when their object identities are independent.
 * @param plan - Current document.
 * @param bound - Drawings participating in semantic records.
 */
export function groupTextLines(plan: StaticPlan, bound: ReadonlySet<SourceElement>): void {
  const document = plan.base.xml.get(plan.documentPath)!.root;
  if (sourceChild(document, "CustomTags") || sourceChild(document, "Annotations") || sourceChild(document, "Extensions")) return;
  for (const { path } of plan.base.pages) {
    const content = sourceChild(plan.base.xml.get(path)!.root, "Content");
    if (content) for (const layer of sourceChildren(content, "Layer")) regroup(plan, path, layer, bound);
  }
}
