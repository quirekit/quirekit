// createPresentation — default placeholders are centred on the chosen slide size.

import { describe, expect, it } from 'vitest';
import {
  addContentSlide,
  addTitleSlide,
  createPresentation,
  getShapeBoundsResolved,
  getSlideShapes,
  getSlideSize,
  type PresentationSize,
} from '../src/api/index.ts';

describe('fn API: createPresentation placeholder geometry', () => {
  it.each<PresentationSize>(['16:9', '4:3'])('centres every inherited placeholder horizontally on a %s slide', (size) => {
    const pres = createPresentation({ size });
    const { width } = getSlideSize(pres)!;
    const slides = [addTitleSlide(pres, 'Title'), addContentSlide(pres, { title: 'Heading', body: 'Point' })];
    for (const slide of slides) {
      const shapes = getSlideShapes(slide);
      expect(shapes.length).toBeGreaterThan(0);
      for (const shape of shapes) {
        const bounds = getShapeBoundsResolved(pres, shape)!;
        expect(bounds.x + bounds.w / 2).toBeCloseTo(width / 2, -2);
        expect(bounds.x + bounds.w).toBeLessThanOrEqual(width);
      }
    }
  });
});
