import { resolveQuireBlockFlowDistance } from "./spacing";
import type { QuireBlockFlowInput } from "./types";

/** Edge spacing a child of a plain container handed to the container. */
interface HeldEdgeSpacing {
  /** Space before the container's first child. */
  readonly before: number;
  /** Space after the container's last child. */
  readonly after: number;
}

/** Edge spacing held by child inputs whose own spacing moved to their container. */
const heldEdgeSpacing = new WeakMap<object, HeldEdgeSpacing>();

/**
 * Moves the outer spacing of a plain container's edge child to the container.
 *
 * A container without borders or padding has no edge of its own, so, as with CSS margin collapsing, the space
 * before its first child and after its last child collapse with the container's siblings rather than add to them.
 * The child keeps that spacing as held spacing, which {@link readQuireContainerEdgeSpacing} returns.
 *
 * @param input - Child input after its neighbour-dependent spacing is resolved.
 * @param first - Whether the child is the container's first block.
 * @param last - Whether the child is the container's last block.
 * @returns The input with its edge spacing removed, or the input itself when it has none on its edges.
 */
export function holdQuireContainerEdgeSpacing<Input extends QuireBlockFlowInput>(input: Input, first: boolean, last: boolean): Input {
  const before = first ? resolveQuireBlockFlowDistance(input.spacingBefore) : 0;
  const after = last ? resolveQuireBlockFlowDistance(input.spacingAfter) : 0;
  if (before === 0 && after === 0) return input;
  const held = { ...input, ...(before === 0 ? {} : { spacingBefore: 0 }), ...(after === 0 ? {} : { spacingAfter: 0 }) };
  heldEdgeSpacing.set(held, { before, after });
  return held;
}

/**
 * @param first - The container's first child input, if any.
 * @param last - The container's last child input, if any.
 * @returns Spacing the container takes on from its edge children.
 */
export function readQuireContainerEdgeSpacing(
  first: QuireBlockFlowInput | undefined,
  last: QuireBlockFlowInput | undefined
): Pick<QuireBlockFlowInput, "spacingBefore" | "spacingAfter"> {
  const before = first === undefined ? 0 : heldEdgeSpacing.get(first)?.before ?? 0;
  const after = last === undefined ? 0 : heldEdgeSpacing.get(last)?.after ?? 0;
  return { ...(before === 0 ? {} : { spacingBefore: before }), ...(after === 0 ? {} : { spacingAfter: after }) };
}

/**
 * Collapses a flow's leading spacing with the space after the content that precedes the flow elsewhere, such as the
 * end of the previous section. Only the part of the first block's space before that exceeds it remains.
 *
 * @param inputs - Flow inputs in order.
 * @param previousAfter - Space after the preceding content.
 * @returns Inputs whose first block keeps only the remaining space before.
 */
export function collapseQuireLeadingSpacing<Input extends QuireBlockFlowInput>(inputs: readonly Input[], previousAfter: number): readonly Input[] {
  const first = inputs[0];
  const before = resolveQuireBlockFlowDistance(first?.spacingBefore);
  if (first === undefined || before === 0 || previousAfter <= 0) return inputs;
  const remaining = Math.max(0, before - previousAfter);
  const { spacingBefore: _before, ...rest } = first;
  return [{ ...rest, ...(remaining === 0 ? {} : { spacingBefore: remaining }) } as Input, ...inputs.slice(1)];
}
