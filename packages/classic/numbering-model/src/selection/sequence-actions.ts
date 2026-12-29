import type { QuireEditorState } from "@quirekit/core";
import { readSequenceActions, type SequenceItem } from "@quirekit/numbering";
import type { Node as ProseMirrorNode } from "@quirekit/pm";
import type { WordNumberingRegistry, WordNumberingSequenceActionState } from "../types";
import {
  resolveWordNumberingCounterKey,
  resolveWordNumberingRegistry,
  resolveWordParagraphNumbering
} from "../model";
import { resolveWordNumberingLevel } from "../resolver";
import { defaultWordNumberingParagraphTypes } from "./query";

/** One ordered paragraph with the list it belongs to. */
interface OrderedParagraph extends SequenceItem {
  /** Absolute position immediately before the paragraph. */
  readonly position: number;
  /** Concrete list of the paragraph. */
  readonly numId: string;
}

/**
 * Reads WPS-like restart and continue eligibility for one ordered marker.
 *
 * @param state - Current canonical editor state.
 * @param position - Absolute position immediately before the target paragraph.
 * @param paragraphTypes - Registered paragraph-like node names.
 * @returns Exact sequence actions, or undefined for a non-ordered target.
 */
export function readWordNumberingSequenceActionState(
  state: Pick<QuireEditorState, "doc">,
  position: number,
  paragraphTypes: readonly string[] = defaultWordNumberingParagraphTypes
): WordNumberingSequenceActionState | undefined {
  const registry = resolveWordNumberingRegistry(state.doc.attrs.wordNumberingRegistry);
  const target = state.doc.nodeAt(position);
  // Bullets, tasks and plain paragraphs are answered without reading the rest of the document.
  if (target === null || readOrderedParagraph(target, position, registry) === undefined) return undefined;
  const ordered = collectOrderedParagraphs(state.doc, registry, paragraphTypes);
  const index = ordered.findIndex((entry) => entry.position === position);
  if (index < 0) return undefined;
  const { continueFrom, ...actions } = readSequenceActions(ordered, index);
  // A part of a list that starts again counts on from the part before it.
  const from = continueFrom === index ? precedingIndex(ordered, index) : continueFrom;
  return { ...actions, continuationNumId: from === null ? null : ordered[from]!.numId };
}

/**
 * @param ordered - Ordered paragraphs in document order.
 * @param index - One of them.
 * @returns Index of the paragraph before it at its level in the same list, or null.
 */
function precedingIndex(ordered: readonly OrderedParagraph[], index: number): number | null {
  const { key, level } = ordered[index]!;
  for (let at = index - 1; at >= 0; at -= 1) if (ordered[at]!.key === key && ordered[at]!.level === level) return at;
  return null;
}

/**
 * Collects ordered paragraphs in canonical document order.
 *
 * @param document - Canonical document.
 * @param registry - Document numbering registry.
 * @param paragraphTypes - Registered paragraph-like node names.
 * @returns Ordered paragraphs with valid numbering references.
 */
function collectOrderedParagraphs(
  document: ProseMirrorNode,
  registry: WordNumberingRegistry,
  paragraphTypes: readonly string[]
): readonly OrderedParagraph[] {
  const allowed = new Set(paragraphTypes);
  const paragraphs: OrderedParagraph[] = [];
  document.descendants((node, position) => {
    if (!node.isTextblock || !allowed.has(node.type.name)) return true;
    const paragraph = readOrderedParagraph(node, position, registry);
    if (paragraph !== undefined) paragraphs.push(paragraph);
    return false;
  });
  return paragraphs;
}

/**
 * Reads one paragraph as a member of an ordered list.
 *
 * @param node - Paragraph-like node.
 * @param position - Absolute position immediately before it.
 * @param registry - Document numbering registry.
 * @returns Ordered paragraph, or undefined for a bullet, a task or an unnumbered paragraph.
 */
function readOrderedParagraph(
  node: ProseMirrorNode,
  position: number,
  registry: WordNumberingRegistry
): OrderedParagraph | undefined {
  const numbering = resolveWordParagraphNumbering(node.attrs.wordNumbering);
  if (numbering === null || numbering.task !== null) return undefined;
  const definition = resolveWordNumberingLevel(registry, numbering.numId, numbering.level)?.level;
  if (definition === undefined || definition.format === "bullet") return undefined;
  return {
    position,
    numId: numbering.numId,
    key: resolveWordNumberingCounterKey(registry, numbering.numId),
    level: numbering.level,
    definition,
    startOverride: numbering.startOverride
  };
}
