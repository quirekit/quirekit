import { resolveQuireBlockFlowAdditionalBefore, resolveQuireBlockFlowTrailingDistance } from "../spacing";
import type { QuireBlockFlowInput } from "../types";
import type { QuireBlockFramePlacement } from "./types";

/** Block-flow input that may sit in a frame. */
type FlowInput = QuireBlockFlowInput & { readonly frame?: QuireBlockFramePlacement | undefined };

/** Where the next sibling of a block flow goes. */
export interface QuireBlockFlowCursor {
  /** Next in-flow position. */
  readonly y: number;
  /** Last in-flow sibling, whose spacing collapses with the next one. */
  readonly previous?: FlowInput | undefined;
  /** Frame the last sibling sat in: its key, the bottom of its content and its last block. */
  readonly frame?: { readonly key: string; readonly bottom: number; readonly previous: FlowInput } | undefined;
}

/**
 * Places one sibling. An in-flow block follows the previous in-flow block with collapsed spacing; a framed block
 * stacks under the previous block of the same frame, or opens its frame at its offset below the current flow position.
 *
 * @param cursor - Flow state before the block.
 * @param input - The block.
 * @returns Position of the block's border box.
 */
export function placeQuireBlockFlowChild(cursor: QuireBlockFlowCursor, input: FlowInput): number {
  const frame = input.frame;
  if (frame === undefined) return cursor.y + resolveQuireBlockFlowAdditionalBefore(input, cursor.previous);
  if (cursor.frame?.key === frame.key) return cursor.frame.bottom + resolveQuireBlockFlowAdditionalBefore(input, cursor.frame.previous);
  return cursor.y + frame.offsetY + resolveQuireBlockFlowAdditionalBefore(input, undefined);
}

/**
 * Advances the flow past one placed sibling. A framed block takes no room in the text flow: only its frame grows.
 *
 * @param cursor - Flow state before the block.
 * @param input - The block.
 * @param y - Its position from `placeQuireBlockFlowChild`.
 * @param extent - Its content extent.
 * @param blockGap - Gap between in-flow siblings.
 * @returns Flow state after the block.
 */
export function advanceQuireBlockFlowCursor(
  cursor: QuireBlockFlowCursor,
  input: FlowInput,
  y: number,
  extent: number,
  blockGap: number
): QuireBlockFlowCursor {
  const bottom = y + extent + resolveQuireBlockFlowTrailingDistance(input);
  if (input.frame === undefined) return { y: bottom + blockGap, previous: input };
  return { y: cursor.y, previous: cursor.previous, frame: { key: input.frame.key, bottom, previous: input } };
}
