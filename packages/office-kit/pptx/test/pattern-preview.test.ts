import { expect, it } from 'vitest';
import {
  addBlankSlide, addSlideShape, createPresentation, getShapePatternFill, getSlideShapes, getSlides,
  inches, loadPresentation, savePresentation, setShapePatternFill,
} from '../src/api/index.ts';
import { PATTERN_PRESETS } from '../src/internal/drawingml/fill.ts';
import { renderSlideToSvg } from '../../preview/src/index.ts';

it('preserves every DrawingML fill and distinguishes the actual tile geometry without generated ids', async () => {
  const deck = createPresentation();
  const colors = {foreground:'#123456', background:'#ABCDEF'};
  for (const preset of PATTERN_PRESETS) {
    const shape = addSlideShape(addBlankSlide(deck), {preset:'rect', x:inches(1), y:inches(1), w:inches(3), h:inches(2)});
    setShapePatternFill(shape, {preset, ...colors});
  }
  const saved = await loadPresentation(await savePresentation(deck));
  const tiles = getSlides(saved).map((slide, index) => {
    const preset = PATTERN_PRESETS[index]!;
    expect(getShapePatternFill(saved, getSlideShapes(slide)[0]!)).toMatchObject({preset, ...colors});
    const tile = renderSlideToSvg(saved, slide).match(/<pattern\b.*?<\/pattern>/su)?.[0];
    expect(tile).toContain(colors.foreground);
    expect(tile).toContain(colors.background);
    return tile!.replace(/ id="[^"]+"/gu, '');
  });
  expect(new Set(tiles).size).toBe(54);
});
