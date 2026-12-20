import { expect, it } from 'vitest';
import { unzipSync, zipSync, strFromU8, strToU8 } from 'fflate';
import {
  addBlankSlide, addSlideSmartArt, createPresentation, editSmartArt, emu, getShapeSmartArt, getSlideShapes,
  getSlides, getSlideXmlString, getSmartArtDrawing, loadPresentation, replaceSmartArtText, replaceTextInPresentation, replaceTextInSlide,
  replaceTokensInPresentation, replaceTokensInSlide, savePresentation,
} from '@quirekit/office-kit-pptx';

/** @returns A diagram with repeated tokens, duplicate labels and a group fallback. */
function sample() {
  const deck = createPresentation();
  const slide = addBlankSlide(deck);
  const frame = addSlideSmartArt(slide, {
    x: emu(10), y: emu(20), w: emu(4200000), h: emu(1800000), layout: 'process',
    nodes: [{ text: '{{team}} + {{team}}' }, { text: '{{team}}' }, { text: '{{team}}' }],
  });
  return { deck, slide, frame };
}

it('keeps template values and ordinary replacements visible to native and portable readers', async () => {
  const { deck, slide, frame } = sample();
  expect(replaceTokensInSlide(slide, { team: 'Research' })).toBeGreaterThan(0);
  expect(getShapeSmartArt(frame)?.nodes[0]?.text).toBe('Research + Research');
  expect(replaceTextInSlide(slide, 'Research', '{{label}}')).toBeGreaterThan(0);
  expect(getSmartArtDrawing(frame)).toContain('{{label}}');
  expect(replaceTokensInPresentation(deck, { label: 'Dept 10' })).toBeGreaterThan(0);
  expect(replaceTextInPresentation(deck, /Dept (\d+)/u, 'Group $1')).toBeGreaterThan(0);
  const saved = getSlides(await loadPresentation(await savePresentation(deck)))[0]!;
  const native = getSlideShapes(saved)[0]!;
  expect(getShapeSmartArt(native)?.nodes.map(n => n.text)).toEqual(['Group 10 + Group 10', 'Group 10', 'Group 10']);
  expect(getSmartArtDrawing(native)?.match(/Group 10/gu)).toHaveLength(4);
  expect(getSlideXmlString(saved).match(/Group 10/gu)).toHaveLength(4);
});

it('matches across runs, keeps their styles and rejects stale or overlapping edits without partial writes', async () => {
  const files = unzipSync(await savePresentation(sample().deck));
  for (const name of ['ppt/diagrams/data1.xml', 'ppt/diagrams/drawing1.xml']) {
    files[name] = strToU8(strFromU8(files[name]!).replace('<a:t>{{team}} + {{team}}</a:t>',
      '<a:t>{{te</a:t></a:r><a:r><a:rPr b="1"/><a:t>am}} + {{team}}</a:t>'));
  }
  const deck = await loadPresentation(zipSync(files));
  const slide = getSlides(deck)[0]!, frame = getSlideShapes(slide)[0]!;
  const [a, b] = getShapeSmartArt(frame)!.nodes;
  const update = { id: a!.id, before: a!.text, start: 0, end: 8, text: 'A & B' };
  for (const bad of [{ ...update, start: 2 }, { ...update, id: b!.id, before: 'stale' }, { ...update, id: b!.id, before: b!.text, text: '' }]) {
    expect(() => editSmartArt(frame, { op: 'replace', edits: [update, bad] })).toThrow();
    expect(getShapeSmartArt(frame)?.nodes[0]?.text).toBe(a!.text);
  }
  editSmartArt(frame, { op: 'replace', edits: [update, { ...update, start: 11, end: 19, text: 'C' }] });
  expect(getShapeSmartArt(frame)?.nodes.map(n => n.text)).toEqual(['A & B + C', '{{team}}', '{{team}}']);
  const saved = unzipSync(await savePresentation(deck));
  for (const key of ['ppt/diagrams/data1.xml', 'ppt/diagrams/drawing1.xml', 'ppt/slides/slide1.xml']) {
    const result = strFromU8(saved[key]!);
    expect(result).toContain('A &amp; B');
    expect(result).toContain('<a:rPr b="1"/><a:t> + C</a:t>');
  }
});

it('keeps earlier slides intact on rejection and never interprets inserted tokens twice', () => {
  const { deck, frame } = sample();
  addSlideSmartArt(addBlankSlide(deck), {
    x: emu(10), y: emu(20), w: emu(4200000), h: emu(1800000), layout: 'list',
    nodes: [{ text: '{{bad}}' }, { text: 'ok' }],
  });
  expect(() => replaceTokensInPresentation(deck, { team: 'changed', bad: '' })).toThrow();
  expect(getShapeSmartArt(frame)?.nodes[1]?.text).toBe('{{team}}');
  expect(replaceTokensInPresentation(deck, { team: '{{bad}}', bad: 'second' })).toBe(4);
  const first = getSlides(deck)[0]!;
  expect(getSlideXmlString(first).match(/{{bad}}/g)).toHaveLength(4);
  expect(getShapeSmartArt(getSlideShapes(first)[0]!)?.nodes[0]?.text).toBe('{{bad}} + {{bad}}');
});

it('preflights other frames before publishing and rejects cuts through surrogate pairs', () => {
  const { slide, frame } = sample();
  const second = addSlideSmartArt(slide, {
    x: emu(10), y: emu(20), w: emu(4200000), h: emu(1800000), layout: 'list',
    nodes: [{ text: '📚 study' }, { text: 'ok' }],
  });
  const first = getShapeSmartArt(frame)!.nodes[0]!, other = getShapeSmartArt(second)!.nodes[0]!;
  expect(() => replaceSmartArtText(new Map([
    [frame, [{ id: first.id, before: first.text, start: 0, end: 8, text: 'changed' }]],
    [second, [{ id: other.id, before: other.text, start: 1, end: 2, text: 'broken' }]],
  ]))).toThrow();
  expect(getShapeSmartArt(frame)?.nodes[0]?.text).toBe(first.text);
  expect(getShapeSmartArt(second)?.nodes[0]?.text).toBe(other.text);
});
