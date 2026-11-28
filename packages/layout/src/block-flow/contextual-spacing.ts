import type { QuireContextualSpacingBlockInput } from "./types";

const contextSignature = /\|ctx:[01]{2}/u;
const groupSignature = /\|group:[01]{2}$/u;

/**
 * Applies contextual spacing between a block and its sibling blocks.
 *
 * A contextual block ignores its spacing on each side that faces a sibling with the same spacing key; the remaining
 * spacing then collapses with the neighbour's as usual. The result depends only on the block's own spacing context
 * and the neighbours' keys, so an input already adjusted for other neighbours is re-derived correctly.
 *
 * @param input - Block input carrying its own spacing context.
 * @param previousKey - Spacing key of the previous sibling block, if it has one.
 * @param nextKey - Spacing key of the next sibling block, if it has one.
 * @returns The input with spacing and signature for these neighbours.
 */
export function applyQuireContextualSpacing<Input extends QuireContextualSpacingBlockInput>(
  input: Input,
  previousKey: string | undefined,
  nextKey: string | undefined
): Input {
  const context = input.spacingContext;
  if (context === undefined || !context.contextual) return input;
  const suppressBefore = previousKey === context.key;
  const suppressAfter = nextKey === context.key;
  const before = suppressBefore ? 0 : context.before;
  const after = suppressAfter ? 0 : context.after;
  const suffix = suppressBefore || suppressAfter ? `|ctx:${Number(suppressBefore)}${Number(suppressAfter)}` : "";
  const signature = input.layoutSignature === undefined ? undefined : withContextSignature(input.layoutSignature, suffix);
  if ((input.spacingBefore ?? 0) === before && (input.spacingAfter ?? 0) === after && signature === input.layoutSignature) return input;
  const { spacingBefore: _before, spacingAfter: _after, layoutSignature: _signature, ...rest } = input;
  return {
    ...rest,
    ...(before === 0 ? {} : { spacingBefore: before }),
    ...(after === 0 ? {} : { spacingAfter: after }),
    ...(signature === undefined ? {} : { layoutSignature: signature })
  } as Input;
}

/**
 * Replaces the contextual-spacing part of a signature. It stays ahead of a trailing border-group part, which the
 * border join expects at the end.
 *
 * @param signature - Current layout signature.
 * @param suffix - New contextual-spacing part, or empty.
 * @returns Signature with exactly one contextual-spacing part.
 */
function withContextSignature(signature: string, suffix: string): string {
  const base = signature.replace(contextSignature, "");
  const group = base.search(groupSignature);
  return group < 0 ? base + suffix : base.slice(0, group) + suffix + base.slice(group);
}
