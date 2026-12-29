import type { Transaction } from "@quirekit/pm";
import {
  resolveWordNumberingListId,
  resolveWordNumberingRegistry,
  resolveWordParagraphNumbering,
  splitWordNumberingInstance
} from "../model";

/** A part of a list whose numbering starts again. */
export interface StartWordNumberingSequenceOptions {
  /** Position before the first paragraph of the part. */
  readonly position: number;
  /** Number the part starts at, or null to number it as if nothing started again. */
  readonly start: number | null;
  /** Registered paragraph-like node names. */
  readonly paragraphTypes: readonly string[];
  /** Position before the last selected paragraph: starts up to it are removed. The first paragraph when omitted. */
  readonly until?: number | undefined;
}

/**
 * Starts numbering again at one paragraph. The paragraphs that count on from it move to an instance of their own with
 * it, as Word writes them, so each keeps its former list when the edit is tracked.
 *
 * @param tr - Transaction receiving the registry and the paragraphs.
 * @param options - Where and at which number.
 */
export function startWordNumberingSequence(tr: Transaction, options: StartWordNumberingSequenceOptions): void {
  const numbering = resolveWordParagraphNumbering(tr.doc.nodeAt(options.position)?.attrs.wordNumbering);
  const registry = resolveWordNumberingRegistry(tr.doc.attrs.wordNumberingRegistry);
  if (numbering === null || registry.nums[numbering.numId] === undefined) return;
  const part = splitWordNumberingInstance(registry, numbering.numId);
  tr.setDocAttribute("wordNumberingRegistry", part.registry);
  moveWordNumberingSequence(tr, { ...options, numId: part.numId });
}

/**
 * Moves the paragraphs that count on from one paragraph to another instance of the same list. They end before the next
 * start and before a shallower level, which starts the level again on its own.
 *
 * @param tr - Transaction receiving the paragraphs.
 * @param options - The first paragraph, its start and the instance to move to.
 */
export function moveWordNumberingSequence(
  tr: Transaction,
  options: StartWordNumberingSequenceOptions & {
    /** Instance to move to. */
    readonly numId: string;
  }
): void {
  const { position, start, numId, until = position } = options;
  const allowed = new Set(options.paragraphTypes);
  const doc = tr.doc;
  const registry = resolveWordNumberingRegistry(doc.attrs.wordNumberingRegistry);
  const first = resolveWordParagraphNumbering(doc.nodeAt(position)?.attrs.wordNumbering);
  if (first === null) return;
  const list = resolveWordNumberingListId(registry, first.numId);
  const moved = new Set([first.numId]);
  let ended = false;
  doc.nodesBetween(position, doc.content.size, (node, at) => {
    if (ended) return false;
    if (!node.isTextblock || !allowed.has(node.type.name)) return true;
    const numbering = at < position ? null : resolveWordParagraphNumbering(node.attrs.wordNumbering);
    if (numbering === null) return false;
    // Selected parts of the list join the first one; what follows them comes along.
    if (at <= until && resolveWordNumberingListId(registry, numbering.numId) === list) moved.add(numbering.numId);
    if (!moved.has(numbering.numId)) return false;
    if (at > until && (numbering.startOverride !== null || numbering.level < first.level)) {
      ended = true;
      return false;
    }
    tr.setNodeMarkup(at, undefined, {
      ...node.attrs, wordNumbering: { ...numbering, numId, startOverride: at === position ? start : null }
    });
    return false;
  });
}
