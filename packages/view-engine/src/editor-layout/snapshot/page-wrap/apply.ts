import type { QuireTextLineSlot } from "@quirekit/renderer";
import type { QuireBlockLayoutInput, QuireBlockTextFlowReflow } from "../../../layout/engine/block-types";
import { createQuireBlockFlowSlotSignature } from "../../../layout/engine/flow-exclusion/slots";
import type { QuirePageWrapFeedback } from "./types";

/**
 * Applies page-derived slots and bands before block placement without changing source state.
 * @param inputs - Current immutable source inputs.
 * @param feedback - Candidate slots and bands from exact accepted page projections.
 * @returns Inputs whose native shaping and local-wrap callbacks share the same slots.
 */
export function applyQuirePageWrapSlots(inputs: readonly QuireBlockLayoutInput[], feedback?: QuirePageWrapFeedback): readonly QuireBlockLayoutInput[] {
  if (!feedback?.slots.size && !feedback?.bands.size) return inputs;
  const { slots, bands } = feedback;
  return inputs.map(input => {
    if (input.layoutProvider) return input;
    if (input.children) return { ...input, children: applyQuirePageWrapSlots(input.children, feedback) };
    const candidate = slots.get(input.range.from), original = input.textFlowReflow;
    if (!candidate || !original) return bandExclusions(input, bands);
    const textFlowReflow: QuireBlockTextFlowReflow = { ...original,
      /** @param rows - Locally derived wrap slots. @param _signature - Original local signature. @param placement - Exact source placement. @returns Shape constrained by both page and local exclusions. */
      reflow(rows, _signature, placement) {
        const combined = intersectRows(candidate.rows, rows, input.inlineContentWidth ?? Infinity);
        return original.reflow(combined, createQuireBlockFlowSlotSignature(combined), placement);
      }
    };
    const shaped = original.reflow(candidate.rows, candidate.signature, { from: input.range.from, id: input.id });
    return bandExclusions({ ...input, ...shaped, textFlowReflow,
      layoutSignature: `${input.layoutSignature ?? input.id}\u0000page-wrap:${candidate.signature}` }, bands);
  });
}

/** @param input - Shaped source input. @param bands - Page bands by source anchor id. @returns Input whose sibling exclusions carry their page band. */
function bandExclusions(input: QuireBlockLayoutInput, bands: QuirePageWrapFeedback["bands"]): QuireBlockLayoutInput {
  const exclusions = input.localFlowExclusions;
  if (!exclusions?.some(item => bands.has(item.sourceAnchorId))) return input;
  return { ...input, localFlowExclusions: exclusions.map(item => bands.has(item.sourceAnchorId) ? { ...item, pageBand: bands.get(item.sourceAnchorId) } : item) };
}

/** @param page - Page-derived slots. @param local - Earlier local wrap slots. @param width - Default physical width. @returns Intersection preserving full-width fallback after each source ends. */
function intersectRows(page: readonly (readonly QuireTextLineSlot[])[], local: readonly (readonly QuireTextLineSlot[])[], width: number): readonly (readonly QuireTextLineSlot[])[] {
  return Array.from({ length: Math.max(page.length, local.length) }, (_, index) => {
    const left = page[index] ?? [{ x: 0, width }], right = local[index] ?? [{ x: 0, width }];
    return left.flatMap(a => right.flatMap(b => {
      const x = Math.max(a.x, b.x), end = Math.min(a.x + a.width, b.x + b.width);
      return end > x ? [{ x, width: end - x }] : [];
    }));
  });
}
