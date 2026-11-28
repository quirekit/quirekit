import { mapQuireAiSourcePos } from "../changes/map";
import type { QuireAiSourceDocument } from "../types";
import type { QuireAiSourceSnapshot } from "./types";

/** Most ranges kept between two views; beyond it every block counts as changed. */
const rangeLimit = 1000;
/** Most ids named per kind of change. */
const listLimit = 30;

/** Names the blocks people changed outside the AI since the model last saw the document. */
export interface QuireAiSourceOutsideChanges {
  /**
   * Compares the snapshot shown now with the one shown last, and starts a new comparison.
   * @param snapshot - Snapshot the model is about to see.
   * @param removals - Whether to name blocks that are gone; an edit result leaves them out, since the AI may have deleted them itself.
   * @returns A note naming changed, added and removed blocks, or "" when nothing changed outside the AI.
   */
  note(snapshot: QuireAiSourceSnapshot, removals?: boolean): string;
  /** Stops following the document. */
  destroy(): void;
}

/**
 * Follows transactions without AI attribution, such as collaborators' edits arriving through the
 * collaboration session or the user typing, and keeps their ranges mapped to current positions.
 * A block is "changed outside" when such a range touches it, so the AI's own edits never count.
 * @param document - Source document port.
 * @returns Change tracker.
 */
export function createQuireAiSourceOutsideChanges(document: QuireAiSourceDocument): QuireAiSourceOutsideChanges {
  let seen: ReadonlySet<string> | null = null;
  let ranges: { from: number; to: number }[] = [];
  let overflow = false;
  const unsubscribe = document.subscribe(transaction => {
    if (seen === null || transaction.changes.length === 0) return;
    // Earlier outside ranges follow every transaction; only unattributed transactions add new ones.
    ranges = ranges.map(range => ({ from: mapQuireAiSourcePos(transaction.changes, range.from, -1), to: mapQuireAiSourcePos(transaction.changes, range.to, 1) }));
    if (transaction.agent !== null) return;
    for (const change of transaction.changes) {
      const from = mapQuireAiSourcePos(transaction.changes, change.from, -1);
      ranges.push({ from, to: from + change.insert.length });
    }
    if (ranges.length > rangeLimit) { ranges = []; overflow = true; }
  });
  return {
    note(snapshot, removals = true) {
      const previous = seen, touched = ranges, all = overflow;
      seen = new Set(snapshot.blocks.map(block => block.id));
      ranges = []; overflow = false;
      if (previous === null || (touched.length === 0 && !all)) return "";
      const edited: string[] = [], added: string[] = [];
      for (const block of snapshot.blocks) {
        if (!all && !touched.some(range => range.from <= block.to && block.from <= range.to)) continue;
        (previous.has(block.id) ? edited : added).push(block.id);
      }
      const removed = removals ? [...previous].filter(id => !seen!.has(id)) : [];
      const parts = [["edited", edited], ["added", added], ["removed", removed]] as const;
      const named = parts.filter(([, ids]) => ids.length > 0)
        .map(([label, ids]) => `${label} ${ids.slice(0, listLimit).join(", ")}${ids.length > listLimit ? ` and ${ids.length - listLimit} more` : ""}`);
      if (named.length === 0) return "";
      return `Changed by others since you last saw the document: ${named.join("; ")}. The content below is current; read those blocks again before changing them.\n`;
    },
    destroy: unsubscribe
  };
}
