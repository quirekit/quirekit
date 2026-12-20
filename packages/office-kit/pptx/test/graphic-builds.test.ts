import { expect, it } from 'vitest';
import {
  addBlankSlide, addSlideChart, addSlideSmartArt, addTitleSlide, createPresentation, getSlideAnimations, getSlides,
  editSmartArt, getShapeSmartArt, getSmartArtAnimationPoints, removeSlideAnimation, getSlideShapes, getSlideXmlString, inches, loadPresentation, savePresentation, setShapeAnimation, updateSlideAnimation, writeEffectTiming,
} from '@quirekit/office-kit-pptx';
import { renderSlideToSvg } from '../../preview/src/index.ts';

const box = { x: inches(1), y: inches(1), w: inches(6), h: inches(3) };

it('authors category, series, point and diagram builds as native groups of click steps', async () => {
  const deck = createPresentation();
  for (const chartBuild of ['category', 'series', 'categoryEl', 'seriesEl'] as const) {
    const slide = addBlankSlide(deck);
    const chart = addSlideChart(slide, { ...box, spec: { kind: 'column', categories: ['A', 'B', 'C'],
      series: [{ name: 'East', values: [1, 2, 3] }, { name: 'West', values: [2, 3, 4] }] } });
    setShapeAnimation(chart, { effect: 'fadeIn', chartBuild });
    const steps = getSlideAnimations(slide);
    expect(steps).toHaveLength(1 + (chartBuild === 'series' ? 2 : chartBuild === 'category' ? 3 : 6));
    expect(steps[0]!.target).toMatchObject({ kind: 'chart', build: 'gridLegend' });
    expect(steps[2]!.target).toMatchObject(chartBuild === 'categoryEl' ? { series: 1, category: 0 }
      : chartBuild === 'seriesEl' ? { series: 0, category: 1 } : { build: chartBuild });
    expect(renderSlideToSvg(deck, slide).match(/data-pptx-chart-point=/gu)).toHaveLength(6);
    const before = getSlideXmlString(slide);
    expect(() => setShapeAnimation(chart, { effect: 'fadeIn', diagramBuild: 'one' })).toThrow();
    expect(getSlideXmlString(slide)).toBe(before);
    updateSlideAnimation(slide, steps[1]!.id!, { durationMs: 900 });
    expect(getSlideAnimations(slide)[1]!.target).toEqual(steps[1]!.target);
  }
  const slide = addBlankSlide(deck);
  const diagram = addSlideSmartArt(slide, { ...box, layout: 'process', nodes: [{ text: 'A' }, { text: 'B' }] });
  setShapeAnimation(diagram, { effect: 'fadeIn', diagramBuild: 'one' });
  const copy = await loadPresentation(await savePresentation(deck));
  const pages = getSlides(copy);
  expect(getSlideAnimations(pages[4]!)).toHaveLength(2);
  const points = getSmartArtAnimationPoints(getSlideShapes(pages[4]!)[0]!);
  expect(points).toEqual(getSlideAnimations(pages[4]!).map(({ target }) => target.kind === 'diagram' && target.modelId));
  expect(getSmartArtAnimationPoints(getSlideShapes(pages[0]!)[0]!)).toBeNull();
  const svg = renderSlideToSvg(copy, pages[4]!);
  for (const { target } of getSlideAnimations(pages[4]!))
    expect(target.kind === 'diagram' && svg.includes(target.modelId)).toBe(true);
  pages.forEach((s, i) => {
    expect(getSlideAnimations(s)).toEqual(getSlideAnimations(getSlides(deck)[i]!));
    expect(getSlideXmlString(s).match(/<p:bldGraphic\b/gu)).toHaveLength(1);
  });
});

it('includes finite repeats and grapheme intervals in the next group start and rejects indefinite chains', () => {
  for (const repeat of [null, 2, 'untilEnd'] as const) {
    const slide = addTitleSlide(createPresentation(), 'A👩‍💻 B');
    const shape = getSlideShapes(slide)[0]!;
    setShapeAnimation(shape, { effect: 'fadeIn', durationMs: 500, delayMs: 50 });
    const id = getSlideAnimations(slide)[0]!.id!;
    expect(writeEffectTiming(slide, id, { repeat, iteration: { by: 'letter', intervalMs: 120 } })).toBe(true);
    const chain = () => setShapeAnimation(shape, { effect: 'fadeOut', start: 'afterPrevious' });
    if (repeat === 'untilEnd') {
      expect(chain).toThrow();
      expect(getSlideAnimations(slide)).toHaveLength(1);
    } else {
      chain();
      expect(getSlideXmlString(slide)).toContain('delay="' + ((repeat ?? 1) * 500 + 290) + '"');
      updateSlideAnimation(slide, id, { durationMs: 700 });
      expect(getSlideXmlString(slide)).toContain('delay="' + ((repeat ?? 1) * 700 + 290) + '"');
    }
  }
});

it('preserves animated identities on reflow and prunes a build only with its last step', () => {
  const deck = createPresentation();
  const slide = addBlankSlide(deck);
  const diagram = addSlideSmartArt(slide, { ...box, layout: 'list', nodes: [{ text: 'A' }, { text: 'B' }] });
  setShapeAnimation(diagram, { effect: 'fadeIn', diagramBuild: 'one' });
  const steps = getSlideAnimations(slide);
  const id = getShapeSmartArt(diagram)!.nodes[0]!.id;
  editSmartArt(diagram, { op: 'move', parent: null, id, position: 2 });
  const svg = renderSlideToSvg(deck, slide);
  for (const { target } of steps) expect(target.kind === 'diagram' && svg.includes(target.modelId)).toBe(true);
  expect(() => editSmartArt(diagram, { op: 'remove', id })).toThrow(/animat/i);
  expect(getShapeSmartArt(diagram)!.nodes.map(n => n.text)).toEqual(['B', 'A']);
  removeSlideAnimation(slide, steps[0]!.id!);
  expect(getSlideXmlString(slide)).toContain('<p:bldGraphic');
  editSmartArt(diagram, { op: 'remove', id });
  removeSlideAnimation(slide, steps[1]!.id!);
  expect(getSlideXmlString(slide)).not.toContain('<p:bldGraphic');
});

it('retimes existing automatic chains when repeat or text iteration changes', () => {
  const slide = addTitleSlide(createPresentation(), 'ABC');
  const shape = getSlideShapes(slide)[0]!;
  setShapeAnimation(shape, { effect: 'fadeIn', durationMs: 500 });
  setShapeAnimation(shape, { effect: 'spin', start: 'afterPrevious', durationMs: 250 });
  setShapeAnimation(shape, { effect: 'fadeOut', start: 'afterPrevious' });
  const first = getSlideAnimations(slide)[0]!.id!;
  expect(writeEffectTiming(slide, first, { repeat: 2, iteration: { by: 'letter', intervalMs: 120 } })).toBe(true);
  const updated = getSlideXmlString(slide);
  expect(updated).toContain('delay="1240"');
  expect(updated).toContain('delay="1490"');
  expect(writeEffectTiming(slide, first, { repeat: 'untilEnd' })).toBe(false);
  expect(getSlideXmlString(slide)).toBe(updated);
});

it('reveals lines with the corresponding node in native builds without adding clicks', () => {
  for (const layout of ['process', 'cycle', 'hierarchy'] as const) {
    const deck = createPresentation();
    const slide = addBlankSlide(deck);
    const nodes = ['A', 'B', 'C'].map((text, i) => ({ text, level: i && layout === 'hierarchy' ? 2 : 1 }));
    const frame = addSlideSmartArt(slide, { ...box, layout, nodes });
    const before = renderSlideToSvg(deck, slide);
    setShapeAnimation(frame, { effect: 'fadeIn', diagramBuild: 'one' });
    const targets = getSlideAnimations(slide).map(s => s.target.kind === 'diagram' && s.target.modelId);
    const svg = renderSlideToSvg(deck, slide);
    const marks = [...svg.matchAll(/data-pptx-diagram-id="([^"]+)"/gu)].map(match => match[1]!.split(' '));
    expect(targets).toHaveLength(3);
    expect(marks).toHaveLength(layout === 'process' ? 5 : layout === 'cycle' ? 6 : 7);
    expect(marks.filter(ids => ids.some(id => targets.includes(id)))).toHaveLength(marks.length);
    expect(marks.filter(ids => ids.includes(String(targets[0])))).toHaveLength(1);
    expect(before.match(/data-pptx-diagram-id=/gu)).toHaveLength(marks.length);
  }
});
