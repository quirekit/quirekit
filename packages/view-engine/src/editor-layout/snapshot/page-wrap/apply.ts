import { intersectQuireTextLineSlotRows, pinQuireSourceCapabilities } from "@quirekit/layout/inline";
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
  if (!feedback?.slots.size && !feedback?.bands.size && !feedback?.pins?.size) return inputs;
  const { slots, bands, pins } = feedback;
  return inputs.map(pinned => {
    if (pinned.layoutProvider) return slots.has(pinned.range.from) ? { ...pinned, inlineContentWidth: slots.get(pinned.range.from)!.rows[0]![0]!.width } : pinned;
    if (pinned.children) return { ...pinned, children: applyQuirePageWrapSlots(pinned.children, feedback) };
    const input = pins?.size && pinned.sourceCapabilities ? { ...pinned, sourceCapabilities: pinQuireSourceCapabilities(pinned.sourceCapabilities, pins) } : pinned;
    const candidate = slots.get(input.range.from), original = input.textFlowReflow;
    if (!candidate || !original) return bandExclusions(input, bands);
    const textFlowReflow: QuireBlockTextFlowReflow = { ...original,
      /** @param rows - Locally derived wrap slots. @param _signature - Original local signature. @param placement - Exact source placement. @returns Shape constrained by both page and local exclusions. */
      reflow(rows, _signature, placement) {
        const combined = intersectQuireTextLineSlotRows(candidate.rows, rows, input.inlineContentWidth ?? Infinity);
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
