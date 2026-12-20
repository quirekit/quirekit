import { describe, expect, it } from 'vitest';
import { readMathSurfaceScale } from './viewport';

/**
 * Reads the scale of a surface with the given layout and viewport size.
 * @param layout - Layout width and height.
 * @param viewport - Viewport width and height.
 * @returns Resolved scale.
 */
function scale(layout: readonly [number, number], viewport: readonly [number, number]) {
  return readMathSurfaceScale({ offsetWidth: layout[0], offsetHeight: layout[1] } as HTMLElement,
    { width: viewport[0], height: viewport[1] } as DOMRect);
}

describe('formula surface scale', () => {
  it('follows an ancestor animation', () => {
    expect(scale([700, 200], [686, 196])).toEqual({ x: 0.98, y: 0.98 });
  });

  it('ignores layout rounding and surfaces without a size', () => {
    expect(scale([700, 200], [700.4, 199.6])).toEqual({ x: 1, y: 1 });
    expect(scale([0, 0], [0, 0])).toEqual({ x: 1, y: 1 });
  });
});
