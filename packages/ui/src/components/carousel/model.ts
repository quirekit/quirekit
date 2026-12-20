/** @param value - Requested visible or moving slide count. @returns A safe CSS grid dimension. */
export function carouselSlideCount(value: number): number {
  return Number.isFinite(value) ? Math.max(1, Math.floor(value)) : 1;
}

/**
 * @param index - Card index.
 * @param page - Centered card.
 * @param count - Number of cards.
 * @param loop - Whether both neighbors may cross an end of the list.
 * @param rtl - Whether the visual axis is reversed.
 * @returns The transform and stacking order of this card in the stage.
 */
export function carouselCardStyle(index: number, page: number, count: number, loop: boolean, rtl: boolean) {
  let distance = index - page;
  if (loop && count > 2) {
    if (distance > count / 2) distance -= count;
    if (distance < -count / 2) distance += count;
  }
  const depth = Math.abs(distance);
  const side = (rtl ? -1 : 1) * Math.sign(distance);
  const shift = depth === 0 ? 0 : 38 + (depth - 1) * 22;
  return {
    transform: `translateX(${side * shift}%) scale(${1 - Math.min(depth, 3) * 0.14})`,
    zIndex: 10 - Math.min(depth, 9),
    opacity: depth > 2 ? 0 : 1
  };
}

/**
 * @param destination - Requested absolute or one-step card movement.
 * @param page - Current zero-based page.
 * @param count - Number of cards.
 * @param loop - Whether card navigation wraps.
 * @returns The accepted page for the given navigation policy.
 */
export function carouselCardPage(destination: number | 'previous' | 'next', page: number, count: number, loop: boolean): number {
  if (!count) return 0;
  const next = typeof destination === 'number' ? destination : page + (destination === 'previous' ? -1 : 1);
  return loop ? (next + count) % count : Math.min(count - 1, Math.max(0, next));
}

/** @param value - Requested delay or shorthand. @returns Positive delay or zero to disable automatic movement. */
export function carouselAutoplayDelay(value: boolean | number): number {
  return value === true ? 4000 : typeof value === 'number' && value > 0 ? value : 0;
}
