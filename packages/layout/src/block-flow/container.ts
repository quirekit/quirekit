import { containsSpecializedBlock } from "./specialization";
import { advanceQuireBlockFlowCursor, placeQuireBlockFlowChild, type QuireBlockFlowCursor } from "./frame/cursor";
import type { QuireBlockFramePlacement } from "./frame/types";
import {
  resolveQuireBlockFlowAdditionalBefore,
  resolveQuireBlockFlowTrailingDistance
} from "./spacing";
import type {
  LayoutQuireBlockFlowContainerOptions,
  LayoutQuireBlockFlowInputOptions,
  QuireBlockFlowBox,
  QuireBlockFlowContainer,
  QuireBlockFlowContainerCacheKey,
  QuireBlockFlowInput
} from "./types";

/** Block input that may sit in a frame. */
type FramedInput = QuireBlockFlowInput & { readonly frame?: QuireBlockFramePlacement | undefined };

/** Internal callback that lays out one child input. */
export type LayoutBlockFlowChild<
  Input extends QuireBlockFlowInput,
  Box extends QuireBlockFlowBox
> = (options: LayoutQuireBlockFlowInputOptions<Input, Box>) => Box;

/**
 * Lays out one source-order block container with neutral cache reuse.
 *
 * @param options - Container geometry, children, cache, and typed services.
 * @param layoutChild - Recursive input layout callback supplied by the orchestrator.
 * @returns Canonical container geometry.
 */
export function layoutBlockFlowContainerInternal<
  Input extends QuireBlockFlowInput,
  Box extends QuireBlockFlowBox
>(
  options: LayoutQuireBlockFlowContainerOptions<Input, Box>,
  layoutChild: LayoutBlockFlowChild<Input, Box>
): QuireBlockFlowContainer<Box> {
  const children: Box[] = [];
  const cacheKey = createContainerCacheKey(options);
  const cache = options.cache;
  let specialized: boolean | undefined;
  /** @returns Whether any child subtree holds consumer-owned layout; scanned on first use. */
  const containsSpecialized = (): boolean => specialized ??= options.children.some((child) =>
    containsSpecializedBlock(child, options)
  );
  // Only the changed-range hooks read the specialization scan, so a cache
  // without them does not pay for visiting every child.
  const rangeReuse = options.dirtyRange != null && cache !== undefined
    && (cache.appendContainerPrefix ?? cache.getContainerPrefix
      ?? cache.appendContainerSuffix ?? cache.getContainerSuffix) !== undefined
    && !containsSpecialized();
  let nextY = options.rect.y;
  let childIndex = 0;
  // Last in-flow child and its box, which framed siblings do not replace; -1 until one is laid out here.
  let flowIndex = -1;
  let flowBoxIndex = -1;
  let frame: QuireBlockFlowCursor["frame"];
  let suffixAttempted = false;

  if (rangeReuse && options.dirtyRange != null) {
    const appended = options.cache?.appendContainerPrefix?.({
      key: cacheKey,
      children: options.children,
      dirtyRange: options.dirtyRange,
      target: children
    });
    if (appended !== undefined && appended.childCount > 0) {
      nextY = appended.nextY;
      childIndex = appended.childCount;
    } else if (options.cache?.appendContainerPrefix === undefined) {
      const reused = options.cache?.getContainerPrefix?.(
        cacheKey,
        options.children,
        options.dirtyRange
      );
      if (reused !== undefined && reused.childCount > 0) {
        children.push(...reused.children);
        nextY = reused.nextY;
        childIndex = reused.childCount;
      }
    }
  }

  for (; childIndex < options.children.length; childIndex += 1) {
    const child = options.children[childIndex]!;
    if (
      rangeReuse
      && !suffixAttempted
      && options.dirtyRange != null
      && child.range.from > options.dirtyRange.to
      && canAttemptContainerSuffix(child)
      && resolveQuireBlockFlowAdditionalBefore(
        child,
        options.children[childIndex - 1]
      ) === 0
    ) {
      suffixAttempted = true;
      const appended = options.cache?.appendContainerSuffix?.({
        key: cacheKey,
        children: options.children,
        startIndex: childIndex,
        nextY,
        dirtyRange: options.dirtyRange,
        target: children
      });
      if (appended !== undefined && appended.childCount > 0) {
        nextY = appended.nextY;
        childIndex += appended.childCount - 1;
        continue;
      }
      if (options.cache?.appendContainerSuffix === undefined) {
        const reused = options.cache?.getContainerSuffix?.(
          cacheKey,
          options.children,
          childIndex,
          nextY,
          options.dirtyRange
        );
        if (reused !== undefined && reused.childCount > 0) {
          children.push(...reused.children);
          nextY = reused.nextY;
          childIndex += reused.childCount - 1;
          continue;
        }
      }
    }

    // A framed child leaves the text flow: it sits in its frame and the flow position stays where it was.
    const framed = (child as FramedInput).frame !== undefined;
    const previousInFlow = flowIndex < 0 ? options.children[childIndex - 1] : options.children[flowIndex];
    const spacingBefore = framed ? 0 : resolveQuireBlockFlowAdditionalBefore(child, previousInFlow);
    if (spacingBefore > 0) {
      const previous = children[flowBoxIndex < 0 ? children.length - 1 : flowBoxIndex];
      if (previous !== undefined) {
        children[flowBoxIndex < 0 ? children.length - 1 : flowBoxIndex] = extendBlockHeight(previous, spacingBefore);
      }
      nextY += spacingBefore;
    }
    const childY = framed ? placeQuireBlockFlowChild({ y: nextY, frame }, child) : nextY;
    const childBox = layoutChild({
      input: child,
      x: options.rect.x,
      y: childY,
      width: options.rect.width,
      blockHeight: options.blockHeight,
      blockGap: options.blockGap,
      fragmentBlockSize: options.fragmentBlockSize,
      cache: options.cache,
      dirtyRange: options.dirtyRange,
      resolveChildren: options.resolveChildren,
      isSpecialized: options.isSpecialized,
      layoutSpecialized: options.layoutSpecialized,
      decorateBox: options.decorateBox
    });
    if (framed) {
      frame = advanceQuireBlockFlowCursor({ y: nextY, frame }, child, childY, childBox.rect.height, options.blockGap).frame;
      children.push(childBox);
      continue;
    }
    frame = undefined;
    flowIndex = childIndex;
    flowBoxIndex = children.length;
    const spacingAfter = resolveQuireBlockFlowTrailingDistance(child);
    const spaced = spacingAfter > 0
      ? extendBlockHeight(childBox, spacingAfter)
      : childBox;
    children.push(spaced);
    nextY += spaced.rect.height + options.blockGap;
  }

  const container: QuireBlockFlowContainer<Box> = {
    id: options.id,
    range: options.range,
    rect: {
      x: options.rect.x,
      y: options.rect.y,
      width: options.rect.width,
      height: children.length === 0
        ? 0
        : nextY - options.rect.y - options.blockGap
    },
    children
  };
  if (cache?.setContainer !== undefined && !containsSpecialized()) {
    cache.setContainer(cacheKey, options.children, container);
  }
  return container;
}

/** Creates the stable cache key for one block-flow container. */
function createContainerCacheKey<
  Input extends QuireBlockFlowInput,
  Box extends QuireBlockFlowBox
>(options: LayoutQuireBlockFlowContainerOptions<Input, Box>): QuireBlockFlowContainerCacheKey {
  return {
    id: options.id,
    x: options.rect.x,
    y: options.rect.y,
    width: options.rect.width,
    blockHeight: options.blockHeight,
    blockGap: options.blockGap,
    fragmentBlockSize: options.fragmentBlockSize
  };
}

/** Reports whether a clean child has enough metadata for suffix reuse. */
function canAttemptContainerSuffix(input: QuireBlockFlowInput): boolean {
  return input.estimated === true
    || Object.getOwnPropertyDescriptor(input, "layoutSignature") !== undefined;
}

/** Extends one consumer box downward without moving its content. */
function extendBlockHeight<Box extends QuireBlockFlowBox>(
  box: Box,
  extraHeight: number
): Box {
  return { ...box, rect: { ...box.rect, height: box.rect.height + extraHeight } };
}
