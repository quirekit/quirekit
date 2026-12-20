import { expect, it } from 'vitest';
import {
  addBlankSlide, addSlideLine, addSlideShape, createPresentation, emu, getShapeStrokeArrow, getShapeStrokeDash,
  getShapeStrokePattern, getSlides, getSlideShapes, getSlideXmlString, loadPresentation,
  savePresentation, setShapeFill, setShapeStroke, setShapeStrokeArrow, setShapeStrokeDash,
} from '@quirekit/office-kit-pptx';
import { renderSlideToSvg } from '../../preview/src/index.ts';

it('replaces the entire dash choice and retains line ends after saving and projecting to SVG', async () => {
  const deck = createPresentation();
  const slide = addBlankSlide(deck);
  const line = addSlideLine(slide, {
    from: { x: emu(95250), y: emu(95250) }, to: { x: emu(952500), y: emu(95250) },
    color: '#115588', widthEmu: 19050,
  });
  setShapeStrokeArrow(line, 'tail', { type: 'stealth', length: 'lg' });
  setShapeStrokeDash(line, 'dot');
  setShapeStrokeDash(line, [5, 2.5, 1, 2]);
  const copy = await loadPresentation(await savePresentation(deck));
  const page = getSlides(copy)[0]!;
  const stroke = getSlideShapes(page)[0]!;
  expect(getShapeStrokePattern(stroke, copy)).toEqual([5, 2.5, 1, 2]);
  expect(getShapeStrokeDash(stroke)).toBeNull();
  expect(getSlideXmlString(page)).toContain('<a:ds d="500000" sp="250000"');
  expect(getSlideXmlString(page)).not.toContain('prstDash');
  expect(renderSlideToSvg(copy, page)).toContain('stroke-dasharray="10.00 5.00 2.00 4.00"');
  for (const bad of [[], [1], [1, 0], [-1, 2], [Infinity, 2], [1, 1e-8]]) {
    expect(() => setShapeStrokeDash(stroke, bad)).toThrow();
    expect(getShapeStrokePattern(stroke)).toEqual([5, 2.5, 1, 2]);
  }
  setShapeStrokeDash(stroke, 'solid');
  expect(getShapeStrokePattern(stroke)).toBe('solid');
  expect(getSlideXmlString(page)).not.toContain('custDash');
  expect(getShapeStrokeArrow(stroke, 'tail')).toMatchObject({ type: 'stealth', length: 'lg' });
});

it('draws an open arrow with length along the line and width across it', () => {
  const deck = createPresentation();
  const slide = addBlankSlide(deck);
  const line = addSlideLine(slide, {
    from: { x: emu(95250), y: emu(95250) }, to: { x: emu(952500), y: emu(95250) },
    color: '#115588', widthEmu: 19050,
  });
  setShapeStrokeArrow(line, 'tail', { type: 'arrow', width: 'sm', length: 'lg' });
  const svg = renderSlideToSvg(deck, slide);
  expect(svg).toContain('markerHeight="3.5"');
  expect(svg).toContain('stroke-linejoin="miter"');
  expect(svg).toMatch(/<marker [^>]+><path [^>]+fill="none" stroke="#115588"/i);
});

it('centres oval and diamond markers and keeps the line inside a triangular head', () => {
  const deck = createPresentation();
  const slide = addBlankSlide(deck);
  const line = addSlideLine(slide, {
    from: { x: emu(95250), y: emu(95250) }, to: { x: emu(952500), y: emu(95250) },
    color: '#115588', widthEmu: 19050,
  });
  setShapeStrokeArrow(line, 'head', { type: 'oval', width: 'sm', length: 'lg' });
  setShapeStrokeArrow(line, 'tail', { type: 'diamond' });
  const svg = renderSlideToSvg(deck, slide);
  expect(svg).toContain('refX="2.5" refY="1" markerWidth="5" markerHeight="2"');
  expect(svg).toContain('refX="1.5" refY="1.5" markerWidth="3" markerHeight="3"');
  setShapeStrokeArrow(line, 'tail', { type: 'triangle' });
  const arrow = renderSlideToSvg(deck, slide);
  expect(arrow).toContain('x2="95.00"');
  expect(arrow).toContain('refX="0.5" refY="1.5"');
});

it.each(['chartX', 'chartStar', 'chartPlus'])('paints the %s glyph above its backing fill', preset => {
  const deck = createPresentation();
  const slide = addBlankSlide(deck);
  const shape = addSlideShape(slide, {
    preset, x: emu(0), y: emu(0), w: emu(952500), h: emu(762000),
  });
  setShapeFill(shape, '#C5E0FC');
  setShapeStroke(shape, { color: '#32679D', widthEmu: 19050 });
  expect(renderSlideToSvg(deck, slide)).toMatch(/fill="#C5E0FC".*stroke="#32679D"/i);
});
