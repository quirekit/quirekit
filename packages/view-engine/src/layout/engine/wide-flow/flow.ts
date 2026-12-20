import {
  advanceQuireBlockFlowCursor,
  forwardQuireLayoutSignature,
  placeQuireBlockFlowChild,
  resolveQuireBlockFlowAdditionalBefore,
  resolveQuireBlockFlowTrailingDistance,
  appendQuireChildSpan,
  compactQuireChildSpans,
  createQuireChildSpanList,
  type QuireBlockFlowCursor,
  type QuireChildSpan,
  type QuireChildSpanList
} from "@quirekit/layout/block-flow";
import { shiftCanvasLeafBlockLayoutBox, shiftQuireStableLeafBox } from "../../cache/block/layout-shift";
import { acceptsQuireBoxRelocation } from "../../cache/block/relocation/admission";
import { createQuireSpannedContainerBox, readQuireBlockInputSpans } from "../../spans";
import type { QuireBlockLayoutInput } from "../block-types";
import type { QuireLayoutBox } from "../types";
import { isSameQuireWideFlowGeometry, resolveQuireWideFlowCandidates } from "./reuse";
import type { QuireWideFlowRequest } from "./types";

/** Boxes before a successor's leading distance extended them, keyed by the extended box. */
const unextendedBoxes = new WeakMap<QuireLayoutBox, QuireLayoutBox>();

/**
 * Lays out a container whose children are held as spans.
 *
 * The flow walks the children in source order exactly like ordinary block
 * flow: leading distance not covered by the previous sibling extends that
 * sibling's box, each child is placed at the running position, and trailing
 * distance extends its own box. A range of unchanged stable children is not
 * walked: its boxes are kept as spans, moved by the difference between where
 * the flow reaches the range and where it was placed, and the running position
 * jumps past it.
 *
 * @param request - Container input, flow geometry and the ordinary child layout.
 * @returns Container box whose children are held as spans.
 */
export function layoutQuireWideContainer(request: QuireWideFlowRequest): QuireLayoutBox {
  const { input, store } = request;
  const inputs = readQuireBlockInputSpans(input);
  if (inputs === undefined) throw new RangeError(`Container input "${input.id}" holds no child spans.`);
  const geometry = {
    x: request.x, y: request.y, width: request.width, blockHeight: request.blockHeight,
    blockGap: request.blockGap, fragmentBlockSize: request.fragmentBlockSize
  };
  const record = store?.read(input.id);
  const previous = record !== undefined && isSameQuireWideFlowGeometry(record.geometry, geometry) ? record : undefined;
  const candidates = previous === undefined ? [] : resolveQuireWideFlowCandidates(inputs, previous);
  const count = inputs.length;
  const placeBox = createBoxPlacement(inputs);

  // Boxes produced by this frame live in two origin arrays, like fresh inputs:
  // later frames keep referring to the stable ones only.
  const spans: QuireChildSpan<QuireLayoutBox>[] = [];
  const stableBoxes: QuireLayoutBox[] = [];
  const otherBoxes: QuireLayoutBox[] = [];
  let last: { readonly target: QuireLayoutBox[]; readonly at: number } | undefined;
  let nextY = request.y;
  let flowIndex = -1;
  let frame: QuireBlockFlowCursor["frame"];
  let reused = 0;
  let candidate = 0;

  /**
   * @param box - Final or still extendable box of the next child.
   * @param stable - Whether a later frame may move the box instead of placing the child again.
   */
  const emit = (box: QuireLayoutBox, stable: boolean): void => {
    const target = stable ? stableBoxes : otherBoxes;
    appendQuireChildSpan(spans, {
      source: target, sourceStart: target.length, count: 1, positionDelta: 0, flowDelta: 0, indexDelta: 0, stable
    });
    target.push(box);
    last = { target, at: target.length - 1 };
  };

  for (let index = 0; index < count;) {
    const child = inputs.origin(index);
    // Phase 1: distance this child adds before itself belongs to the previous box; a framed child adds none.
    const framed = child.item.frame !== undefined;
    const before = framed ? 0 : resolveQuireBlockFlowAdditionalBefore(child.item, flowIndex < 0 ? undefined : inputs.origin(flowIndex).item);
    if (before > 0) {
      if (last !== undefined) {
        const base = last.target[last.at]!;
        const extended = extendBox(base, before);
        unextendedBoxes.set(extended, base);
        last.target[last.at] = extended;
      } else if (index > 0) {
        throw new RangeError(`Wide flow of "${input.id}" cannot extend a kept box before child ${index}.`);
      }
      nextY += before;
    }

    // Phase 2: keep the boxes of an unchanged range. Its children keep their
    // distances to each other, so the whole range moves by the difference
    // between where the flow now reaches it and where it was placed. Ranges
    // are joined only while they were neighbours in the previous layout too:
    // a child removed between two ranges changed the distance between them.
    while (candidate < candidates.length && candidates[candidate]!.end <= index) candidate += 1;
    const range = candidates[candidate];
    if (previous !== undefined && range !== undefined && range.start <= index) {
      const indexDelta = range.start - range.previousStart;
      const first = previous.boxes.origin(index - indexDelta);
      const dy = nextY - (first.item.rect.y + first.flowDelta);
      let end = range.end;
      let parts = candidate + 1;
      while (parts < candidates.length && candidates[parts]!.start === end
        && candidates[parts]!.start - candidates[parts]!.previousStart === indexDelta) {
        end = candidates[parts]!.end;
        parts += 1;
      }
      // The last box of the range is kept as a span only when nothing follows
      // it now and nothing extended it before; otherwise the flow needs the
      // box as it was before its successor extended it.
      const tail = previous.boxes.origin(end - 1 - indexDelta);
      const base = unextendedBoxes.get(tail.item) ?? tail.item;
      const kept = end === count && base === tail.item ? end : end - 1;
      let tailDelta = 0;
      for (let at = candidate; at < parts; at += 1) {
        const part = candidates[at]!;
        tailDelta = part.positionDelta;
        const from = Math.max(part.start, index) - indexDelta;
        previous.boxes.visitRange(from, Math.min(part.end, kept) - indexDelta, (span, offset, length) => {
          appendQuireChildSpan(spans, {
            source: span.source, sourceStart: span.sourceStart + offset, count: length,
            positionDelta: span.positionDelta + part.positionDelta, flowDelta: span.flowDelta + dy,
            indexDelta: span.indexDelta + indexDelta, stable: true
          });
        });
      }
      last = undefined;
      if (kept < end) {
        emit(placeBox(base, tail.positionDelta + tailDelta, tail.flowDelta + dy, tail.indexDelta + indexDelta, end - 1), true);
      }
      reused += end - index;
      nextY = base.rect.y + tail.flowDelta + dy + base.rect.height + request.blockGap;
      [index, flowIndex, frame] = [end, end - 1, undefined];
      continue;
    }

    // Phase 3: place the child through ordinary block flow; a framed child sits in its frame and leaves the flow as it was.
    const y = framed ? placeQuireBlockFlowChild({ y: nextY, frame }, child.item) : nextY;
    const box = request.layoutChild(inputs.at(index), y);
    if (framed) {
      frame = advanceQuireBlockFlowCursor({ y: nextY, frame }, child.item, y, box.rect.height, request.blockGap).frame;
      // The frame box takes no spacing: the next in-flow child's spacing still extends the last in-flow box.
      const flowLast = last;
      emit(box, false);
      [last, index] = [flowLast, index + 1];
      continue;
    }
    frame = undefined;
    flowIndex = index;
    const trailing = resolveQuireBlockFlowTrailingDistance(child.item);
    const spaced = trailing > 0 ? extendBox(box, trailing) : box;
    emit(spaced, child.stable && acceptsQuireBoxRelocation(spaced));
    nextY += spaced.rect.height + request.blockGap;
    index += 1;
  }

  const work = store?.work ?? { reused: 0, placed: 0, arrays: 0 };
  const list = createQuireChildSpanList(compactQuireChildSpans(spans, (span, offset, at) =>
    placeBox(span.source[span.sourceStart + offset]!, span.positionDelta, span.flowDelta, span.indexDelta, at)), {
    shift: placeBox,
    placements: store?.placements ?? new WeakMap(),
    work
  });
  work.reused += reused;
  store?.write(input.id, { geometry, inputs, boxes: list });
  const height = count === 0 ? 0 : nextY - request.y - request.blockGap;
  return forwardQuireLayoutSignature(createQuireSpannedContainerBox({
    id: input.id,
    range: input.range,
    rect: { x: request.x, y: request.y, width: request.width, height: Math.max(input.minHeight ?? request.blockHeight, height) }
  }, list), input);
}

/**
 * @param box - Box to extend downward.
 * @param distance - Additional flow height.
 * @returns Copy of the box that is taller by the distance; its content does not move.
 */
function extendBox(box: QuireLayoutBox, distance: number): QuireLayoutBox {
  return { ...box, rect: { ...box.rect, height: box.rect.height + distance } };
}

/**
 * Creates the function moving a stable leaf box of one container to its current place.
 *
 * A box whose index in the container changed takes its identity from the
 * current input at the same index: the box id, and the fragment and source
 * anchor ids prefixed by it, end in that index.
 *
 * @param inputs - Child inputs of the frame the boxes belong to.
 * @returns Placement taking the origin box, its position, flow and index deltas and its current child index.
 */
function createBoxPlacement(
  inputs: QuireChildSpanList<QuireBlockLayoutInput>
): (box: QuireLayoutBox, positionDelta: number, flowDelta: number, indexDelta: number, index: number) => QuireLayoutBox {
  return (box, positionDelta, flowDelta, indexDelta, index) => {
    if (positionDelta === 0 && flowDelta === 0 && indexDelta === 0) return box;
    const moved = indexDelta === 0
      ? shiftQuireStableLeafBox(box, positionDelta, flowDelta)
      : shiftCanvasLeafBlockLayoutBox(box, inputs.at(index), flowDelta, positionDelta);
    if (moved === undefined) throw new RangeError(`Stable block box "${box.id}" cannot be moved.`);
    return moved;
  };
}
