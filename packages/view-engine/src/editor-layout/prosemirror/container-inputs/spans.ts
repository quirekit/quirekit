import type { QuireBlockLayoutInput } from "../../../layout/engine/block-types";
import type { QuireContainerInputRecord } from "../../../layout/cache/block/sequence";
import {
  appendQuireChildSpan,
  compactQuireChildSpans,
  createQuireChildSpanList,
  type QuireChildSpan,
  type QuireChildSpanList
} from "@quirekit/layout/block-flow";
import { readQuireTextblockVariantContextKey } from "../block-layout-signature";
import { dependsOnQuireNeighbours, gainsQuireContainerListMarker, readChildEnd } from "./markers";
import { isQuireStableContainerInput, placeQuireContainerInput, placeQuireContainerSpanChild } from "./placement";
import type { QuireContainerChildCollector, QuireContainerCollection, QuireContainerInputReuse } from "./types";

/** Child count from which a nested container is collected as spans. */
const wideContainerChildCount = 64;

/**
 * Collects the children of a wide nested container as spans.
 *
 * Leading and trailing children that are the same nodes as in the previous
 * collection keep their origin inputs: stable ones are taken as whole runs
 * with a position delta and are not looked up, dependent ones are collected
 * again one by one. Trailing children also carry the change of the child
 * count as an index delta, because their ids end in their index. Children
 * between the unchanged prefix and suffix are collected through the ordinary
 * per-child path.
 *
 * @param collection - Current container collection.
 * @param collectChild - Ordinary per-child collector.
 * @returns Child span list, or undefined when the container is collected the ordinary way.
 */
export function collectQuireContainerInputSpans(
  collection: QuireContainerCollection,
  collectChild: QuireContainerChildCollector
): QuireChildSpanList<QuireBlockLayoutInput> | undefined {
  const { node, contentStart, options } = collection;
  const store = options.blockShapeCache?.containerInputs;
  if (store === undefined || collection.path.length === 0 || node.childCount < wideContainerChildCount) return undefined;
  const key = `${collection.path.join(".")}|${options.width}`;
  const context = readQuireTextblockVariantContextKey(options);
  const children = node.content.content;
  const count = children.length;
  const record = store.read(key);
  const reuse = record === undefined || record.width !== options.width || record.context !== context
    ? undefined : planReuse(collection, record);
  const prefix = reuse?.prefix ?? 0;
  const suffix = reuse?.suffix ?? 0;

  // Fresh stable and dependent inputs live in separate origin arrays: a later
  // frame keeps referring to the stable ones, while dependent ones are replaced.
  const spans: QuireChildSpan<QuireBlockLayoutInput>[] = [];
  const stable: QuireBlockLayoutInput[] = [];
  const dependent: QuireBlockLayoutInput[] = [];
  let reused = 0;
  let complete = true;
  /**
   * @param index - Child index.
   * @param offset - Offset of the child inside the container content.
   */
  const collect = (index: number, offset: number): void => {
    const input = collectChild(children[index]!, offset, index);
    if (input === undefined) {
      complete = false;
      return;
    }
    const target = isQuireStableContainerInput(input, options) ? stable : dependent;
    appendQuireChildSpan(spans, {
      source: target, sourceStart: target.length, count: 1,
      positionDelta: 0, flowDelta: 0, indexDelta: 0, stable: target === stable
    });
    target.push(input);
  };
  /**
   * Takes the previous children of an unchanged range.
   *
   * @param from - First child index in the previous collection.
   * @param to - Exclusive end child index in the previous collection.
   * @param delta - Current minus previous document position of the range.
   * @param indexDelta - Current minus previous child index of the range.
   */
  const take = (from: number, to: number, delta: number, indexDelta: number): void => {
    record!.list.visitRange(from, to, (span, offset, length, index) => {
      if (span.stable) {
        appendQuireChildSpan(spans, {
          source: span.source, sourceStart: span.sourceStart + offset, count: length,
          positionDelta: span.positionDelta + delta, flowDelta: 0,
          indexDelta: span.indexDelta + indexDelta, stable: true
        });
        reused += length;
        return;
      }
      for (let at = 0; at < length; at += 1) {
        const origin = span.source[span.sourceStart + offset + at]!;
        collect(index + at + indexDelta, origin.range.from + span.positionDelta + delta - contentStart);
      }
    });
  };

  if (reuse !== undefined) take(0, prefix, reuse.prefixDelta, 0);
  let offset = prefix === 0 ? 0 : readChildEnd(record!.list, prefix - 1) + reuse!.prefixDelta - contentStart;
  for (let index = prefix; index < count - suffix; index += 1) {
    collect(index, offset);
    offset += children[index]!.nodeSize;
  }
  if (reuse !== undefined) {
    const previousCount = record!.list.length;
    take(previousCount - suffix, previousCount, reuse.suffixDelta, count - previousCount);
  }
  // A span list maps child index to input index, so every child must have produced one input.
  if (!complete) return undefined;

  const list = createQuireChildSpanList(compactQuireChildSpans(spans, placeQuireContainerSpanChild), {
    shift: placeQuireContainerInput,
    placements: store.placements,
    work: store.work
  });
  store.work.reused += reused;
  store.write(key, { context, width: options.width, contentStart, contentSize: node.content.size, children, list });
  return list;
}

/**
 * Finds the leading and trailing children that are the same nodes as before.
 *
 * Trailing children are compared from the end, so they are found when
 * children were inserted or removed ahead of them.
 *
 * @param collection - Current container collection.
 * @param record - Record of the previous collection under the same context.
 * @returns Unchanged children and their position deltas, or undefined when none can be taken.
 */
function planReuse(collection: QuireContainerCollection, record: QuireContainerInputRecord): QuireContainerInputReuse | undefined {
  const children = collection.node.content.content;
  const previous = record.children;
  const count = children.length;
  const limit = Math.min(count, previous.length);
  let prefix = 0;
  while (prefix < limit && children[prefix] === previous[prefix]) prefix += 1;
  let suffix = 0;
  while (suffix < limit - prefix && children[count - 1 - suffix] === previous[previous.length - 1 - suffix]) suffix += 1;
  // Grouped borders and contextual spacing follow the neighbours, so such a paragraph next to a change is collected again.
  if (prefix > 0 && prefix < count && dependsOnQuireNeighbours(children[prefix - 1]!, collection.options)) prefix -= 1;
  if (suffix > 0 && prefix + suffix < count && dependsOnQuireNeighbours(children[count - suffix]!, collection.options)) suffix -= 1;
  // A plain container's edge children hand it their outer spacing, so a child that gains or loses an edge is collected again.
  if (count !== previous.length && prefix > 0 && prefix === limit) prefix -= 1; else if (count !== previous.length && prefix === 0 && suffix > 0 && suffix === limit) suffix -= 1;
  if (prefix + suffix === 0) return undefined;
  const prefixDelta = collection.contentStart - record.contentStart;
  const reuse = { prefix, suffix, prefixDelta, suffixDelta: prefixDelta + collection.node.content.size - record.contentSize };
  return gainsQuireContainerListMarker(collection, record, reuse) ? undefined : reuse;
}

