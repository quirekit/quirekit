import { readMindMapDocument } from "../model/document";
import type { MindMapDocument, MindMapNode } from "../model/types";
import { readText } from "../model/validation";
import { isMindMapLabel, readMindMapLink } from "../details/validation";
import { withMindMapLabelColors } from "../details/label-colors/operations";
import type { MindMapTopicDetails } from "../details/types";
import type { MindMapAnnotation } from "../annotations/types";
import { findMindMapMatches } from "./find";
import type { MindMapReplaceResult, MindMapReplaceSkip, MindMapReplaceSkipReason, MindMapSearchMatch, MindMapSearchQuery } from "./types";

/** Changed values of one topic. */
interface TopicChange { text?: string; note?: string; link?: string; labels?: string[] }

/** @param text - Original value. @param matches - Its selected matches. @param replacement - Literal text. @returns The value with every match replaced. */
function substitute(text: string, matches: readonly MindMapSearchMatch[], replacement: string): string {
  let result = text;
  for (const match of [...matches].sort((a, b) => b.start - a.start)) result = result.slice(0, match.start) + replacement + result.slice(match.end);
  return result;
}

/** @param read - Validator that throws on refusal. @returns Whether the value is admitted. */
function admitted(read: () => unknown): boolean {
  try { read(); return true; } catch { return false; }
}

/**
 * Replaces matches of a literal query. The query is searched again on the given map, so a stale
 * match never changes text that no longer matches.
 * @param document - Admitted map. @param query - Query, options, fields and optional branch.
 * @param replacement - Literal replacement; `$` sequences have no meaning.
 * @param only - Reading-order position of the single match to replace; absence replaces every match.
 * @returns The new map with replaced and skipped matches.
 */
export function replaceMindMapMatches(document: MindMapDocument, query: MindMapSearchQuery, replacement: string, only?: number): MindMapReplaceResult {
  const all = findMindMapMatches(document, query).matches;
  const selected = only === undefined ? all : all[only] ? [all[only]!] : [];
  const groups = new Map<string, MindMapSearchMatch[]>();
  for (const match of selected) {
    const key = `${match.field}\u0000${match.owner}\u0000${match.label ?? ""}`;
    (groups.get(key) ?? groups.set(key, []).get(key)!).push(match);
  }
  const topics = new Map<string, TopicChange>(), captions = new Map<string, string>(), skipped: MindMapReplaceSkip[] = [];
  const labelGroups = new Map<string, MindMapSearchMatch[][]>();
  const original = new Map<string, MindMapNode>();
  /** @param node - Topic indexed by identity. */
  const index = (node: MindMapNode): void => { original.set(node.id, node); node.children.forEach(index); };
  [document.root, ...(document.floatingTopics ?? []).map(topic => topic.root)].forEach(index);
  const annotations = new Map((document.annotations ?? []).map(annotation => [annotation.id, annotation]));
  /** @param matches - Matches kept unchanged. @param reason - Why. */
  const skip = (matches: readonly MindMapSearchMatch[], reason: MindMapReplaceSkipReason) => { for (const match of matches) skipped.push({ match, reason }); };
  /** @param id - Topic identity. @returns Its pending change record. */
  const change = (id: string): TopicChange => topics.get(id) ?? topics.set(id, {}).get(id)!;

  // Each value changes as a whole: every selected match in it is replaced, or none is.
  for (const matches of groups.values()) {
    const { field, owner } = matches[0]!;
    if (field === "labels") { (labelGroups.get(owner) ?? labelGroups.set(owner, []).get(owner)!).push(matches); continue; }
    if (field === "relation" || field === "group") {
      const next = substitute(annotations.get(owner)!.text, matches, replacement);
      if (next.length <= 160 && admitted(() => readText(next, "annotation.text"))) captions.set(owner, next); else skip(matches, "invalid-text");
      continue;
    }
    const node = original.get(owner)!, value = field === "text" ? node.text : node.details![field]!;
    const next = substitute(value, matches, replacement);
    if (field === "link" ? !admitted(() => readMindMapLink(next)) : !admitted(() => readText(next, field))) { skip(matches, field === "link" ? "invalid-link" : "invalid-text"); continue; }
    change(owner)[field] = next;
  }

  const colors = new Map(Object.entries(document.labelColors ?? {}));
  // Labels change in order and stay distinct: a label that would repeat another keeps its text.
  for (const [owner, perLabel] of labelGroups) {
    const labels = [...original.get(owner)!.details!.labels!];
    for (const matches of perLabel) {
      const position = matches[0]!.label!, next = substitute(labels[position]!, matches, replacement);
      if (!isMindMapLabel(next)) skip(matches, "invalid-label");
      else if (labels.some((label, other) => other !== position && label === next)) skip(matches, "duplicate-label");
      else {
        // A renamed label keeps its colour unless the new text already has one.
        const color = colors.get(labels[position]!);
        if (color && !colors.has(next)) colors.set(next, color);
        labels[position] = next;
      }
    }
    change(owner).labels = labels;
  }

  const replaced = selected.length - skipped.length;
  if (!replaced) return { document, replaced, skipped: sortSkips(skipped, selected) };
  /** @param node - Original topic. @returns The topic with its pending change applied. */
  const rebuild = (node: MindMapNode): MindMapNode => {
    const edit = topics.get(node.id), children = node.children.map(rebuild);
    if (!edit && children.every((child, position) => child === node.children[position])) return node;
    let details: MindMapTopicDetails | undefined = node.details;
    if (edit && (edit.note !== undefined || edit.link !== undefined || edit.labels)) {
      const { note, ...rest } = { ...details, ...(edit.link === undefined ? {} : { link: edit.link }), ...(edit.labels ? { labels: edit.labels } : {}) } as MindMapTopicDetails;
      const kept = edit.note ?? note;
      details = { ...rest, ...(kept ? { note: kept } : {}) };
    }
    const { details: _omit, ...plain } = node;
    return { ...plain, text: edit?.text ?? node.text, children, ...(details && Object.keys(details).length ? { details } : {}) };
  };
  let next: MindMapDocument;
  // The map's cumulative text budget can refuse a set of values that are each admitted.
  try { next = readMindMapDocument({
    ...document, root: rebuild(document.root),
    ...(document.floatingTopics ? { floatingTopics: document.floatingTopics.map(topic => ({ ...topic, root: rebuild(topic.root) })) } : {}),
    ...(document.annotations ? { annotations: document.annotations.map((annotation): MindMapAnnotation => captions.has(annotation.id) ? { ...annotation, text: captions.get(annotation.id)! } : annotation) } : {})
  }); } catch { return { document, replaced: 0, skipped: selected.map(match => ({ match, reason: "invalid-text" as const })) }; }
  if (colors.size > Object.keys(document.labelColors ?? {}).length) next = withMindMapLabelColors(next, colors);
  return { document: next, replaced, skipped: sortSkips(skipped, selected) };
}

/** @param skipped - Skips in processing order. @param order - Selected matches in reading order. @returns Skips in reading order. */
function sortSkips(skipped: readonly MindMapReplaceSkip[], order: readonly MindMapSearchMatch[]): readonly MindMapReplaceSkip[] {
  const rank = new Map(order.map((match, position) => [match, position]));
  return [...skipped].sort((a, b) => rank.get(a.match)! - rank.get(b.match)!);
}
