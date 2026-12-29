import type { SequenceActions, SequenceItem } from "./types";

/**
 * Reads what "restart numbering" and "continue numbering" can do at one paragraph.
 *
 * Document order decides, not the numbers shown: a paragraph that follows another of its level in the same list can
 * restart, and one that starts its own numbers can continue the nearest earlier list that matches.
 *
 * @param items - Numbered paragraphs in document order.
 * @param index - Paragraph the actions apply to.
 * @returns Available actions.
 */
export function readSequenceActions(items: readonly SequenceItem[], index: number): SequenceActions {
  const target = items[index]!;
  const restarted = target.startOverride != null;
  let matching: number | null = null;
  for (let at = index - 1; at >= 0; at -= 1) {
    const item = items[at]!;
    if (item.level !== target.level) continue;
    if (item.key === target.key) return { canRestart: true, canContinue: restarted, continueFrom: restarted ? index : null };
    if (matching === null && canContinue(target, item)) matching = at;
  }
  return { canRestart: false, canContinue: matching !== null || restarted, continueFrom: matching };
}

/**
 * Reports whether a paragraph can count on from an earlier list, as Word matches them.
 *
 * The top level needs the same format and template; deeper levels join the nearest list with that level.
 *
 * @param target - Paragraph to continue.
 * @param candidate - Earlier paragraph of the same level.
 * @returns Whether the lists match.
 */
function canContinue(target: SequenceItem, candidate: SequenceItem): boolean {
  return target.level > 0
    || (target.definition.format === candidate.definition.format && target.definition.text === candidate.definition.text);
}
