import { describe, expect, it } from 'vitest';
import { renderSlideToSvg } from '../../preview/src/index.ts';
import {
  addBlankSlide, createPresentation, getSlides, inches, setSlideBackgroundGradientFill, setSlideSize,
} from '../src/api/index.ts';

const stops = [{ offset: 0, color: '#000000' }, { offset: 1, color: '#FFFFFF' }] as const;

describe('slide background gradients', () => {
  it.each([[16, 9], [9, 16]] as const)('projects both corners and the side colours on a %i by %i slide', (w, h) => {
    const deck = createPresentation();
    setSlideSize(deck, { width: inches(w), height: inches(h) });
    addBlankSlide(deck);
    const slide = getSlides(deck)[0]!;
    for (const scaled of [true, false]) {
      setSlideBackgroundGradientFill(slide, { angleDeg: 45, scaled, stops });
      const svg = renderSlideToSvg(deck, slide);
      const axis = /<linearGradient\b[^>]*x1="([^"]+)" y1="([^"]+)" x2="([^"]+)" y2="([^"]+)"/u.exec(svg);
      expect(axis).not.toBeNull();
      const [x, y, endX, endY] = axis!.slice(1).map(Number) as [number, number, number, number];
      const dx = endX - x, dy = endY - y;
      /** @param u - Fraction of page width.
       * @param v - Fraction of page height.
       * @returns Position along the actual SVG colour axis before clamping. */
      const at = (u: number, v: number) => ((u - x) * dx + (v - y) * dy) / (dx * dx + dy * dy);
      expect(at(0, 0)).toBeCloseTo(0, 3);
      expect(at(1, 1)).toBeCloseTo(1, 3);
      expect(at(1, 0)).toBeCloseTo(scaled ? 0.5 : w / (w + h), 3);
    }
  });

  it('follows the rectangular page outline for shape gradients', () => {
    const deck = createPresentation();
    addBlankSlide(deck);
    const slide = getSlides(deck)[0]!;
    setSlideBackgroundGradientFill(slide, { path: 'shape', stops,
      focus: { left: 0.25, right: 0.5, top: 0.25, bottom: 0.25 } });
    const svg = renderSlideToSvg(deck, slide);
    expect(svg.match(/<polygon\b/gu)).toHaveLength(4);
    expect(svg).not.toContain('<radialGradient');
  });
});
