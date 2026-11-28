import { getChangedRanges } from "@quirekit/core";
import type { Transaction } from "@quirekit/pm";
import type { QuireDocumentRange } from "@quirekit/renderer";
import {
  isQuirePureTextReplaceStep,
  readQuireStepJson,
  readQuireStepType,
  readQuireTransactionPreviousDocs
} from "./transaction-steps";

/** What one transaction changed, in its own final document. */
export interface QuireTransactionChange {
  /** Bounding range of every step that names what it changed; undefined when no step does. */
  readonly range: QuireDocumentRange | undefined;
  /** Whether a step replaced document structure, as opposed to text, marks or one node in place. */
  readonly structural: boolean;
  /** Whether a step changed one node in place, such as an attribute or node mark step. */
  readonly inPlace: boolean;
  /** Whether a step changed something no range describes, such as a document attribute. */
  readonly unbounded: boolean;
}

/**
 * Derives the document range one transaction changed.
 *
 * Steps that replace content or marks report their range through the position
 * mapping or their own bounds. A step that changes one node in place carries
 * only the node position and leaves the mapping empty; it contributes the
 * range of that node. Any other step is unbounded.
 *
 * @param transaction - Document-changing transaction.
 * @returns Bounding range and the kinds of change it was folded from.
 */
export function deriveQuireTransactionChange(transaction: Transaction): QuireTransactionChange {
  let from = Infinity;
  let to = -Infinity;
  for (const change of getChangedRanges(transaction)) {
    from = Math.min(from, change.newRange.from);
    to = Math.max(to, change.newRange.to);
  }

  const previousDocs = readQuireTransactionPreviousDocs(transaction);
  let structural = false;
  let inPlace = false;
  let unbounded = false;
  transaction.steps.forEach((step, index) => {
    const json = readQuireStepJson(step);
    const ranges = (transaction.mapping.maps[index] as unknown as { readonly ranges?: readonly number[] }).ranges;
    const span = step as unknown as { readonly from?: number; readonly to?: number };
    // Phase 1: steps the mapping or their own bounds already reported above.
    if ((ranges !== undefined && ranges.length > 0) || (span.from !== undefined && span.to !== undefined)) {
      const type = readQuireStepType(step, json);
      structural ||= type !== "addMark" && type !== "removeMark" && !isQuirePureTextReplaceStep(step, previousDocs[index]);
      return;
    }
    // Phase 2: a step naming one node changes that node, wherever later steps moved it.
    if (typeof json.pos !== "number") {
      unbounded = true;
      return;
    }
    inPlace = true;
    const start = transaction.mapping.slice(index).map(json.pos, 1);
    from = Math.min(from, start);
    to = Math.max(to, start + (transaction.doc.nodeAt(start)?.nodeSize ?? 0));
  });

  return { range: from <= to ? { from, to } : undefined, structural, inPlace, unbounded };
}
