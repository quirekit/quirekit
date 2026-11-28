import { groupQuireTextFragmentsIntoLines } from "../../pagination/lines";
import type { QuireDrawingTextFlow, QuireDrawingTextFlowFrame, QuireDrawingTextLayoutBox } from "./types";

/** @param frames - Persisted objects in document order. @returns Single-frame stories and unambiguous chains in their own text order. */
export function resolveQuireDrawingTextFlows<Frame extends QuireDrawingTextFlowFrame>(
  frames: readonly Frame[]
): readonly QuireDrawingTextFlow<Frame>[] {
  const flows: QuireDrawingTextFlow<Frame>[] = [];
  const chains = new Map<string, Frame[]>();
  for (const frame of frames) {
    const link = frame.textFlow;
    if (link === undefined) {
      if (frame.storyId !== null) flows.push({ storyId: frame.storyId, frames: [frame] });
      continue;
    }
    const chain = chains.get(link.chainId);
    if (chain === undefined) chains.set(link.chainId, [frame]);
    else chain.push(frame);
  }
  for (const chain of chains.values()) {
    if (chain.length <= 16) chain.sort((a, b) => a.textFlow!.sequence - b.textFlow!.sequence);
    const author = chain[0]!;
    if (chain.length <= 16 && author.storyId !== null && chain.every((frame, index) =>
      frame.textFlow!.sequence === index && (frame.storyId === null) === (index !== 0))) {
      flows.push({ storyId: author.storyId, frames: chain });
      continue;
    }
    for (const frame of chain) {
      if (frame.storyId !== null) flows.push({ storyId: frame.storyId, frames: [frame] });
    }
  }
  return flows;
}

/**
 * Accepts only complete lines at the boundary of a continuation frame.
 *
 * @param story - Paragraphs measured at the receiving frame's width.
 * @param height - Available block extent inside the frame.
 * @param from - First original position, excluding any synthetic paragraph opening.
 * @returns The local visible layout and the next source position in its range end.
 */
export function fitQuireDrawingTextFlow<Layout extends QuireDrawingTextLayoutBox>(
  story: Layout, height: number, from: number
): Layout {
  const limit = story.rect.y + height;
  const children: QuireDrawingTextLayoutBox[] = [];
  let to = from;
  for (const block of story.children ?? []) {
    const bottom = block.rect.y + block.rect.height;
    if (bottom <= limit) {
      children.push(block.range.from >= from ? block : { ...block, range: { from, to: block.range.to } });
      to = block.range.to;
      continue;
    }
    const fragments = block.textFragments ?? [];
    const overflowingLine = groupQuireTextFragmentsIntoLines(fragments).find(line => line.bottom > limit);
    const visible = overflowingLine ? fragments.filter(fragment => fragment.rect.y < overflowingLine.top) : fragments;
    if (visible.length === 0) break;
    const end = overflowingLine?.from ?? block.range.to;
    const edge = Math.min(limit, overflowingLine?.top ?? bottom);
    children.push({ ...block, range: { from: Math.max(from, block.range.from), to: end }, textFragments: visible,
      rect: { ...block.rect, height: edge - block.rect.y } });
    to = end;
    break;
  }
  return { ...story, children, range: { from, to }, rect: { ...story.rect, height } };
}
