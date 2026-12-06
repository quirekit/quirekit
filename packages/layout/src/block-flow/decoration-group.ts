import { resolveQuireBorderBoxOuterExtent } from "./border-box";
import type { QuireGroupableBlockInput, QuireGroupableDecoration, QuireGroupBorder } from "./types";

const groupSignature = /\|group:[01]{2}$/u;

/**
 * Joins one paragraph to its neighbours' border group.
 *
 * Inside a group the between border, or nothing, replaces the inner top border and the inner bottom keeps only the
 * between border's space, so one box encloses the group. The result depends only on the input's own decoration and
 * the neighbours' keys, so an input already joined under other neighbours is re-derived correctly.
 *
 * @param input - Block input with its own, ungrouped or previously grouped, decoration.
 * @param previousKey - Group key of the previous sibling paragraph, if any.
 * @param nextKey - Group key of the next sibling paragraph, if any.
 * @returns The input with group flags, insets and signature for these neighbours.
 */
export function joinQuireDecorationGroup<Decoration extends QuireGroupableDecoration, Input extends QuireGroupableBlockInput<Decoration>>(
  input: Input,
  previousKey: string | undefined,
  nextKey: string | undefined
): Input {
  const decoration = input.paragraphDecoration;
  const key = decoration?.groupKey;
  if (decoration === undefined || key === undefined) return input;
  const joinsPrevious = previousKey === key;
  const joinsNext = nextKey === key;
  if (joinsPrevious === (decoration.joinsPrevious === true) && joinsNext === (decoration.joinsNext === true)) return input;
  const { joinsPrevious: _previous, joinsNext: _next, ...own } = decoration;
  const start = joinsPrevious ? borderExtent(decoration.between) : borderExtent(decoration.top);
  const end = joinsNext ? decoration.between?.space ?? 0 : borderExtent(decoration.bottom);
  const { blockStartInset: _start, blockEndInset: _end, ...rest } = input;
  const signature = (input.layoutSignature ?? "").replace(groupSignature, "");
  return {
    ...rest,
    paragraphDecoration: { ...own, ...(joinsPrevious ? { joinsPrevious } : {}), ...(joinsNext ? { joinsNext } : {}) },
    ...(start === 0 ? {} : { blockStartInset: start }),
    ...(end === 0 ? {} : { blockEndInset: end }),
    ...(joinsPrevious || joinsNext ? { layoutSignature: `${signature}|group:${Number(joinsPrevious)}${Number(joinsNext)}` }
      : input.layoutSignature === undefined ? {} : { layoutSignature: signature })
  } as Input;
}

/**
 * Resolves how far a grouped paragraph's box reaches below its content to meet the next paragraph of its group.
 *
 * @param bottom - Bottom of the paragraph's decoration rectangle.
 * @param decoration - The paragraph's decoration.
 * @param nextTop - Top of the next sibling's decoration rectangle.
 * @param next - The next sibling's decoration.
 * @returns Extension in CSS pixels; zero when the paragraph does not continue into the next one.
 */
export function resolveQuireDecorationGroupExtension(
  bottom: number,
  decoration: QuireGroupableDecoration | undefined,
  nextTop: number | undefined,
  next: QuireGroupableDecoration | undefined
): number {
  if (decoration?.joinsNext !== true || nextTop === undefined || next?.joinsPrevious !== true) return 0;
  return Math.max(0, nextTop - borderExtent(next.between) - bottom);
}

/**
 * @param border - Horizontal border, if any.
 * @returns Space plus line width the border occupies on the block axis.
 */
function borderExtent(border: QuireGroupBorder | undefined): number {
  return resolveQuireBorderBoxOuterExtent(border);
}
