import { readMindMapDocument } from "../../model/document";
import type { MindMapDocument, MindMapNode } from "../../model/types";
import type { MindMapLabelColor, MindMapLabelColorsPatch } from "../types";
import { checkMindMapLabelColor } from "./read";

/**
 * Colours labels across the whole map: every topic carrying the label shows the same colour.
 * @param document - Canonical source.
 * @param patch - Colour per label text; null returns that label to the neutral default.
 * @returns One validated source replacement, or the original document when nothing changes.
 */
export function setMindMapLabelColors(document: MindMapDocument, patch: MindMapLabelColorsPatch): MindMapDocument {
  const source = readMindMapDocument(document), colors = new Map(Object.entries(source.labelColors ?? {}));
  let changed = false;
  for (const [label, color] of Object.entries(patch)) {
    if (color === null) { changed = colors.delete(label) || changed; continue; }
    checkMindMapLabelColor(label, color);
    if (colors.get(label) === color) continue;
    colors.set(label, color); changed = true;
  }
  return changed ? withMindMapLabelColors(source, colors) : document;
}

/** @param source - Admitted map. @param colors - Complete new colours. @returns The map holding exactly those colours. */
export function withMindMapLabelColors(source: MindMapDocument, colors: ReadonlyMap<string, MindMapLabelColor>): MindMapDocument {
  const { labelColors: _previous, ...rest } = source;
  if (!colors.size) return readMindMapDocument(rest);
  return readMindMapDocument({ ...rest, version: 10, floatingTopics: source.floatingTopics ?? [], annotations: source.annotations ?? [], labelColors: Object.fromEntries(colors) });
}

/** @param roots - Trees to scan, including folded topics. @returns Every label text they carry. */
export function mindMapLabelsIn(roots: readonly MindMapNode[]): ReadonlySet<string> {
  const labels = new Set<string>();
  /** @param node - Current topic. */
  function visit(node: MindMapNode): void { node.details?.labels?.forEach(label => labels.add(label)); node.children.forEach(visit); }
  roots.forEach(visit);
  return labels;
}
