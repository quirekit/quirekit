import { Plugin, PluginKey, type Transaction } from "@quirekit/pm-state";
import { ReplaceAroundStep, type Mappable, type Step } from "@quirekit/pm-transform";
import { remoteMeta } from "./dispatch";

/** Range of content the collaboration binding put into the document. */
type Range = readonly [from: number, to: number];

/** Most ranges remembered; beyond it the oldest go, which only lets an older undo through to the server's check. */
const RANGE_LIMIT = 4096;

/** Options of the local undo guard. */
export interface UndoGuardOptions {
  /**
   * Tells whether a transaction undoes or redoes earlier work.
   *
   * @param transaction - Transaction.
   * @returns Whether it came from the undo history.
   */
  isUndo(transaction: Transaction): boolean;
  /** Called when an undo was refused because it would delete others' content. */
  readonly onRefuse?: (() => void) | undefined;
}

const guardKey = new PluginKey<readonly Range[]>("collabLinearUndoGuard");

/**
 * Builds the local undo protection (proposal 7): the plugin remembers the
 * ranges the collaboration binding inserted, carried through every later
 * transaction, and refuses an undo or redo whose steps would delete any of
 * them. Undoing a format change on others' content deletes nothing and
 * passes. Undoing one's own insertion that others have typed into is refused
 * here; the server's `undo-conflict` covers what arrives concurrently.
 *
 * @param options - Undo detection and refusal notice.
 * @returns Plugin.
 */
export function createUndoGuard(options: UndoGuardOptions): Plugin {
  return new Plugin<readonly Range[]>({
    key: guardKey,
    state: {
      init: () => [],
      apply(transaction, ranges) {
        if (!transaction.docChanged) return ranges;
        const carried = carry(ranges, transaction.mapping);
        if (transaction.getMeta(remoteMeta) !== true) return carried;
        const inserted = insertedRanges(transaction);
        return inserted.length === 0 ? carried : [...carried, ...inserted].slice(-RANGE_LIMIT);
      }
    },
    filterTransaction(transaction, state) {
      if (!transaction.docChanged || !options.isUndo(transaction)) return true;
      const protectedRanges = guardKey.getState(state) ?? [];
      if (protectedRanges.length === 0 || !deletesAny(transaction, protectedRanges)) return true;
      options.onRefuse?.();
      return false;
    }
  });
}

/**
 * Carries ranges through a mapping, dropping the ones deleted.
 *
 * @param ranges - Ranges before.
 * @param mapping - Mapping.
 * @returns Ranges after.
 */
function carry(ranges: readonly Range[], mapping: Mappable): Range[] {
  const out: Range[] = [];
  for (const [from, to] of ranges) {
    const start = mapping.map(from, 1), end = mapping.map(to, -1);
    if (end > start) out.push([start, end]);
  }
  return out;
}

/**
 * Lists the ranges a transaction inserted, in its result's coordinates.
 *
 * @param transaction - Transaction.
 * @returns Inserted ranges.
 */
function insertedRanges(transaction: Transaction): Range[] {
  let ranges: Range[] = [];
  for (const step of transaction.steps) {
    const map = step.getMap();
    ranges = carry(ranges, map);
    map.forEach((_oldStart, _oldEnd, newStart, newEnd) => { if (newEnd > newStart) ranges.push([newStart, newEnd]); });
  }
  return ranges;
}

/**
 * Tells whether a step only swaps a node's own tokens around content it
 * keeps, as changing a paragraph's alignment or style does. Its map reports
 * the tokens as deleted although nothing anyone wrote goes away.
 *
 * @param step - Step.
 * @returns Whether the content stays and as many tokens come back on each side.
 */
function onlyRemarks(step: Step): boolean {
  return step instanceof ReplaceAroundStep
    && step.insert === step.gapFrom - step.from && step.slice.size - step.insert === step.to - step.gapTo;
}

/**
 * Tells whether a transaction's steps delete any part of the ranges.
 *
 * @param transaction - Transaction.
 * @param ranges - Ranges in the document before it.
 * @returns Whether a deletion overlaps one.
 */
function deletesAny(transaction: Transaction, ranges: readonly Range[]): boolean {
  let current: Range[] = [...ranges];
  for (const step of transaction.steps) {
    const map = step.getMap();
    let hit = false;
    if (!onlyRemarks(step)) map.forEach((oldStart, oldEnd) => {
      if (oldEnd > oldStart && current.some(([from, to]) => from < oldEnd && to > oldStart)) hit = true;
    });
    if (hit) return true;
    current = carry(current, map);
  }
  return false;
}
