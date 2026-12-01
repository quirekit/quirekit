// A shape filled with a picture shows the picture and nothing under it, so a
// drawing with a transparent background shows the slide through it.

import { readFile } from 'node:fs/promises';
import { expect, it } from 'vitest';
import { addSlide, addSlideShape, findSlideLayout, inches, loadPresentation, setShapeImageFill } from '../src/api/index.ts';
import { renderSlideToSvg } from '../../preview/src/index.ts';

it('paints no backing colour under a picture fill', async () => {
  const pres = await loadPresentation(await readFile(new URL('./fixtures/minimal/blank.pptx', import.meta.url)));
  const slide = addSlide(pres, { layout: findSlideLayout(pres, 'Blank')! });
  const shape = addSlideShape(slide, { preset: 'rect', x: inches(1), y: inches(1), w: inches(3), h: inches(3) });
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="4" fill="#222222"/></svg>';
  setShapeImageFill(shape, new TextEncoder().encode(svg), { format: 'svg' });
  const out = renderSlideToSvg(pres, slide);
  expect(out).toContain('data:image/svg+xml');
  expect(out).not.toMatch(/#DDD6FE/iu);
});
