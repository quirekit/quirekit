import type { QuireTextFragment } from "../../text";
import { translateBlockFlowTextFragments } from "../text-placement";
import type { QuireBlockFrameExclusion, QuireBlockFrameSpec, QuireFramedBlockInput } from "./types";

/** Reach below a frame that holds a touching line; far below one twip, so only an exactly touching line is caught. */
const touchingLineReach = 0.01;

/**
 * Resolves a frame's interval in a flow of the given width.
 *
 * @param spec - Frame description.
 * @param width - Inline size of the containing flow.
 * @returns Start offset and width, or undefined when the frame sizes to its content.
 */
export function resolveQuireFrameInterval(
  spec: QuireBlockFrameSpec,
  width: number
): { readonly start: number; readonly width: number } | undefined {
  const frameWidth = spec.horizontal.width;
  if (frameWidth === undefined) return undefined;
  const start = spec.horizontal.offset
    ?? (spec.horizontal.align === "end" ? width - frameWidth : spec.horizontal.align === "center" ? (width - frameWidth) / 2 : 0);
  return { start: Math.max(0, start), width: frameWidth };
}

/**
 * Takes a shaped block out of the text flow into its frame. The block keeps its own lines (no reshaping against its
 * own exclusion) and declares the frame, expanded by its clearance, as an exclusion the following siblings wrap
 * around: a rectangle with text on both sides, or a full row band when no text may sit beside it. Applying it again
 * to an already framed input replaces the earlier frame. The frame key must not contain `|`.
 *
 * @param input - Shaped block input.
 * @param spec - Frame description.
 * @param width - Inline size of the containing flow.
 * @returns The framed input.
 */
export function applyQuireBlockFrame<Input extends QuireFramedBlockInput>(
  input: Input,
  spec: QuireBlockFrameSpec,
  width: number
): Input {
  // A frame applied before moved its text; start again from where the text was shaped.
  const shaped = (input.textFragments ?? []) as readonly QuireTextFragment[];
  const unmoved = input.frame?.offsetX === undefined ? shaped : translateBlockFlowTextFragments(shaped, -input.frame.offsetX, 0, undefined);
  const hung = spec.horizontal.align === "before" && spec.horizontal.width === undefined && spec.horizontal.offset === undefined;
  const offsetX = hung ? hangOffset(unmoved, spec.clearance.inline) : 0;
  const fragments = offsetX === 0 ? unmoved : translateBlockFlowTextFragments(unmoved, offsetX, 0, undefined);
  const content = fragments.reduce((extent, fragment) => Math.max(extent, fragment.rect.y + fragment.lineHeight), input.minHeight ?? 0);
  const height = spec.height === undefined ? content
    : spec.height.rule === "exact" ? spec.height.value : Math.max(content, spec.height.value);
  const interval = resolveQuireFrameInterval(spec, width) ?? contentInterval(fragments, width, spec.horizontal);
  const bounds = { x: interval.start, y: 0, width: interval.width, height };
  const { inline, block } = spec.clearance;
  const reach = spec.holdsTouchingLine === true ? touchingLineReach : 0;
  const clearance = { blockStart: block, inlineEnd: inline, blockEnd: block + reach, inlineStart: inline };
  const sourceAnchorId = `${input.id}:frame`;
  const exclusion: QuireBlockFrameExclusion = {
    sourceAnchorId,
    objectId: `frame:${spec.key}`,
    rect: { x: bounds.x - inline, y: -block, width: bounds.width + inline * 2, height: height + block * 2 + reach },
    geometry: spec.wrap === "band" ? { kind: "block-band", bounds, clearance } : { kind: "rectangle", bounds, clearance, side: "both" }
  };
  const { textFlowReflow: _reflow, ...rest } = input;
  return {
    ...rest,
    ...(offsetX === 0 && input.frame?.offsetX === undefined ? {} : { textFragments: fragments }),
    frame: { key: spec.key, offsetY: spec.offsetY, ...(offsetX === 0 ? {} : { offsetX }) },
    // A cached input framed before keeps one frame exclusion and one signature part.
    localFlowExclusions: [...(input.localFlowExclusions ?? []).filter(own => own.sourceAnchorId !== sourceAnchorId), exclusion],
    layoutSignature: `${(input.layoutSignature ?? input.id).replace(/\|frame:[^|]*/u, "")}|frame:${spec.key}:${width}`
  } as unknown as Input;
}

/**
 * @param fragments - Shaped fragments of a hung frame's paragraph.
 * @param clearance - Distance kept between the frame and the text.
 * @returns Horizontal move that ends the text the clearance before the flow's start edge.
 */
function hangOffset(fragments: readonly QuireTextFragment[], clearance: number): number {
  const painted = fragments.filter(fragment => fragment.rect.width > 0);
  return painted.length === 0 ? 0 : -Math.max(...painted.map(fragment => fragment.rect.x + fragment.rect.width)) - clearance;
}

/**
 * Resolves the interval of a frame sized to its content. The frame starts at its anchored edge, so the paragraph's own
 * indentation stays inside it: at its offset, or at the flow start when it aligns to the start; an end-aligned frame
 * reaches the flow end.
 *
 * @param fragments - Shaped fragments of the frame's paragraph.
 * @param width - Inline size of the containing flow.
 * @param horizontal - Horizontal placement of the frame.
 * @returns The interval the frame occupies, or the whole flow when it has no content.
 */
function contentInterval(
  fragments: readonly { readonly rect: { readonly x: number; readonly width: number } }[],
  width: number,
  horizontal: QuireBlockFrameSpec["horizontal"]
): { readonly start: number; readonly width: number } {
  const painted = fragments.filter(fragment => fragment.rect.width > 0);
  if (painted.length === 0) return { start: 0, width };
  const anchored = horizontal.offset ?? (horizontal.align === "center" || horizontal.align === "end" || horizontal.align === "before" ? undefined : 0);
  const start = anchored ?? Math.min(...painted.map(fragment => fragment.rect.x));
  const end = anchored === undefined && horizontal.align === "end" ? width
    : Math.max(...painted.map(fragment => fragment.rect.x + fragment.rect.width));
  return { start, width: end - start };
}
