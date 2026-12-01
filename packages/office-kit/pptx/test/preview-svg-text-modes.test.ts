// SVG-mode parity for vertical text and multi-column bodies (W1).
//
// These exercise the pure-SVG text path (`textLayout: 'svg'`, the server /
// fidelity renderer) against in-memory decks built with the public
// setShapeTextDirection / setShapeTextColumns writers, and assert it now
// honours the same layout decisions the browser (foreignObject) path expresses
// with CSS writing-mode / column-count. Import pattern follows
// test/preview-render-svg.test.ts.

import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  addSlide,
  addSlideTextBox,
  findSlideLayout,
  getSlides,
  inches,
  loadPresentation,
  savePresentation,
  setShapeTextAutoFit,
  setShapeTextAnchor,
  setShapeTextColumns,
  setShapeTextDirection,
  setShapeTextMargins,
  setParagraphTypography,
} from '../src/api/index.ts';
import { readZip, writeZip } from '../src/internal/opc/index.ts';
import { renderSlideToSvg, shapeTextAnchorOffset } from '../../preview/src/index.ts';
import { attrsOf, countTags } from './lib/svg-query.ts';

const fixturePath = fileURLToPath(new URL('./fixtures/minimal/blank.pptx', import.meta.url));

const blankSlide = async () => {
  const pres = await loadPresentation(await readFile(fixturePath));
  const layout = findSlideLayout(pres, 'Blank');
  if (!layout) throw new Error('Blank layout not found');
  return { pres, slide: addSlide(pres, { layout }) };
};

// Enough text to wrap to several lines so column overflow / line stacking is visible.
const LONG = Array.from({ length: 24 }, (_, i) => `Line ${i + 1}`).join('\n');

// X coordinate of every body <text> (those carry text-anchor; bullets do not).
const textXs = (svg: string): number[] =>
  attrsOf(svg, 'text')
    .filter((a) => a['text-anchor'] !== undefined)
    .map((a) => Number(a.x));

it('emergency-wraps overlong Latin words in SVG even with latinLnBrk disabled', async () => {
  const { pres, slide } = await blankSlide();
  const box = addSlideTextBox(slide, {
    x: inches(1),
    y: inches(1),
    w: inches(0.35),
    h: inches(2),
    text: 'ABCDE',
  });
  // The reference desktop app on Mac still splits words wider than the whole text box when
  // latinLnBrk is false; that flag only keeps words intact when they can fit.
  setParagraphTypography(box, 0, { latinLineBreak: false });
  const kept = renderSlideToSvg(pres, slide, { textLayout: 'svg' });
  setParagraphTypography(box, 0, { latinLineBreak: true });
  const split = renderSlideToSvg(pres, slide, { textLayout: 'svg' });
  expect(countTags(kept, 'text')).toBeGreaterThan(1);
  expect(countTags(split, 'text')).toBe(countTags(kept, 'text'));
});

describe('renderSlideToSvg — vertical text (svg mode)', () => {
  it('vert: emitted text is wrapped in a clockwise rotate() transform', async () => {
    const { pres, slide } = await blankSlide();
    const box = addSlideTextBox(slide, {
      x: inches(1),
      y: inches(1),
      w: inches(2),
      h: inches(3),
      text: LONG,
    });
    setShapeTextDirection(box, 'vert');
    const svg = renderSlideToSvg(pres, slide, { textLayout: 'svg' });
    expect(svg).toContain('transform="rotate(90');
    expect(countTags(svg, 'foreignObject')).toBe(0);
    expect(countTags(svg, 'text')).toBeGreaterThan(0);
  });

  it('vert270: rotates the opposite way (270°)', async () => {
    const { pres, slide } = await blankSlide();
    const box = addSlideTextBox(slide, {
      x: inches(1),
      y: inches(1),
      w: inches(2),
      h: inches(3),
      text: LONG,
    });
    setShapeTextDirection(box, 'vert270');
    const svg = renderSlideToSvg(pres, slide, { textLayout: 'svg' });
    expect(svg).toContain('transform="rotate(270');
    expect(svg).not.toContain('transform="rotate(90');
  });

  it('keeps the SVG vertical pivot stable with asymmetric margins', async () => {
    const { pres, slide } = await blankSlide();
    const box = addSlideTextBox(slide, {
      x: inches(1),
      y: inches(1),
      w: inches(2),
      h: inches(3),
      text: 'AB',
    });
    setShapeTextDirection(box, 'vert');
    setShapeTextMargins(box, { left: 100000, top: 500000, right: 700000, bottom: 200000 });
    const svg = renderSlideToSvg(pres, slide, { textLayout: 'svg' });
    const text = attrsOf(svg, 'text').find((a) => a['text-anchor'] !== undefined);
    expect(text).toMatchObject({ x: '104.99', y: '173.03' });
    expect(svg).toContain('rotate(90 207.75 208.5');

    setShapeTextDirection(box, 'vert270');
    const svg270 = renderSlideToSvg(pres, slide, { textLayout: 'svg' });
    const text270 = attrsOf(svg270, 'text').find((a) => a['text-anchor'] !== undefined);
    expect(text270).toMatchObject({ x: '104.99', y: '173.03' });
    expect(svg270).toContain('rotate(270 207.75 208.5');
  });

  it('foreignObject mode still expresses vert as CSS writing-mode', async () => {
    const { pres, slide } = await blankSlide();
    const box = addSlideTextBox(slide, {
      x: inches(1),
      y: inches(1),
      w: inches(2),
      h: inches(3),
      text: LONG,
    });
    setShapeTextDirection(box, 'vert');
    const svg = renderSlideToSvg(pres, slide, { textLayout: 'foreignObject' });
    expect(svg).toContain('writing-mode:vertical-rl');
    expect(countTags(svg, 'foreignObject')).toBeGreaterThan(0);
  });
});

describe('renderSlideToSvg — multi-column text (svg mode)', () => {
  it('2 columns: wrapped lines split across two distinct x-offsets (sequential fill)', async () => {
    const { pres, slide } = await blankSlide();
    const box = addSlideTextBox(slide, {
      x: inches(1),
      y: inches(1),
      w: inches(6),
      h: inches(1.5),
      text: LONG,
    });
    setShapeTextColumns(box, { count: 2, gapEmu: 228600 }); // 0.25in gap
    const svg = renderSlideToSvg(pres, slide, { textLayout: 'svg' });
    const xs = textXs(svg);
    const distinct = [...new Set(xs)].sort((a, b) => a - b);
    expect(distinct.length).toBeGreaterThanOrEqual(2);
    // Column 2 sits to the right of column 1 by (colWidth + gap).
    expect(distinct[1]!).toBeGreaterThan(distinct[0]!);
  });

  it('foreignObject mode still expresses numCol as CSS column-count', async () => {
    const { pres, slide } = await blankSlide();
    const box = addSlideTextBox(slide, {
      x: inches(1),
      y: inches(1),
      w: inches(6),
      h: inches(1.5),
      text: LONG,
    });
    setShapeTextColumns(box, { count: 2, gapEmu: 228600 });
    const svg = renderSlideToSvg(pres, slide, { textLayout: 'foreignObject' });
    expect(svg).toContain('column-count:2');
    expect(svg).toContain('column-gap:');
  });
});

describe('renderSlideToSvg — wordArtVert multi-run stacking (svg)', () => {
  // y of every body <text> (anchored). Upright glyphs each occupy their own
  // stacked row, so distinct y values == number of stacked glyphs.
  const textYs = (svg: string): number[] =>
    attrsOf(svg, 'text')
      .filter((a) => a['text-anchor'] !== undefined)
      .map((a) => Number(a.y));

  // A wordArtVert body splits across two runs only via the template path (the
  // authoring API seeds a single run), so build one, save, and inject a run
  // boundary mid-word through the OPC zip layer — the same hook the chart tests
  // use. "AC"+"EG" must still stack as four separate rows: a per-glyph break
  // that fired only WITHIN a run (not across the boundary) used to drop the last
  // glyph of run 1 and the first of run 2 onto the same row.
  it('stacks every code point on its own row across a run boundary', async () => {
    const pres = await loadPresentation(await readFile(fixturePath));
    const layout = findSlideLayout(pres, 'Blank');
    if (!layout) throw new Error('Blank layout not found');
    const slide = addSlide(pres, { layout });
    const box = addSlideTextBox(slide, {
      x: inches(1),
      y: inches(1),
      w: inches(1.2),
      h: inches(5),
      text: 'ACEG',
    });
    setShapeTextDirection(box, 'wordArtVert');

    const { entries } = readZip(await savePresentation(pres));
    const enc = new TextEncoder();
    const dec = new TextDecoder();
    let injected = false;
    const modified = entries.map((e) => {
      if (!e.name.includes('slides/slide')) return e;
      const xml = dec.decode(e.data);
      if (!xml.includes('<a:t>ACEG</a:t></a:r>')) return e;
      // One run → two runs, with the split mid-word (…AC | EG…).
      injected = true;
      return {
        name: e.name,
        data: enc.encode(
          xml.replace('<a:t>ACEG</a:t></a:r>', '<a:t>AC</a:t></a:r><a:r><a:t>EG</a:t></a:r>'),
        ),
      };
    });
    // Guard: if the run shape changed, the split must still apply — otherwise the
    // test would silently fall back to a single run and stop covering the bug.
    expect(injected).toBe(true);
    const pres2 = await loadPresentation(writeZip(modified));
    const svg = renderSlideToSvg(pres2, getSlides(pres2)[0]!, { textLayout: 'svg' });
    // Four glyphs (A, C, E, G) → four distinct stacked rows. The pre-fix bug
    // merged C and E onto one row, yielding only three.
    expect(new Set(textYs(svg)).size).toBe(4);
  });
});

describe('renderSlideToSvg — normAutofit shrink parity (svg vs foreignObject)', () => {
  // Largest font-size emitted, regardless of unit syntax: `font-size="N"`
  // (svg <text>) or `font-size:Npx` (foreignObject inline style).
  const maxFontPx = (svg: string): number => {
    const sizes: number[] = [];
    for (const m of svg.matchAll(/font-size(?:="|:)\s*([\d.]+)/g)) sizes.push(Number(m[1]));
    return sizes.length ? Math.max(...sizes) : 0;
  };

  // A bare <a:normAutofit/> (no baked fontScale) must shrink overflowing text to
  // fit its box — and BOTH render paths must shrink by the SAME factor, or the
  // server (svg) and browser (foreignObject) previews disagree. Normalising the
  // small-box font against a large-box baseline cancels the px-unit difference
  // between the two paths, leaving only the autofit scale.
  const shrinkRatio = async (mode: 'svg' | 'foreignObject'): Promise<number> => {
    const big = await blankSlide();
    const bigBox = addSlideTextBox(big.slide, {
      x: inches(1),
      y: inches(1),
      w: inches(8),
      h: inches(5),
      text: LONG,
    });
    setShapeTextAutoFit(bigBox, 'normal');
    const bigFont = maxFontPx(renderSlideToSvg(big.pres, big.slide, { textLayout: mode }));

    const small = await blankSlide();
    const smallBox = addSlideTextBox(small.slide, {
      x: inches(1),
      y: inches(1),
      w: inches(2),
      h: inches(1),
      text: LONG,
    });
    setShapeTextAutoFit(smallBox, 'normal');
    const smallFont = maxFontPx(renderSlideToSvg(small.pres, small.slide, { textLayout: mode }));
    return smallFont / bigFont;
  };

  it('both paths shrink a bare normAutofit body, by the same factor', async () => {
    const svgRatio = await shrinkRatio('svg');
    const foRatio = await shrinkRatio('foreignObject');
    // The overflowing small box must visibly shrink in EACH path (this is what
    // regressed: the foreignObject path used to leave bare normAutofit at 1.0).
    expect(svgRatio).toBeLessThan(0.9);
    expect(foRatio).toBeLessThan(0.9);
    // …and shrink by the same scale, so server and browser previews agree.
    expect(Math.abs(svgRatio - foRatio)).toBeLessThan(0.03);
  });
});

describe('renderSlideToSvg — horizontal parity (svg mode)', () => {
  it('a plain horizontal text box is unaffected by the W1 change (snapshot guard)', async () => {
    const { pres, slide } = await blankSlide();
    addSlideTextBox(slide, {
      x: inches(1),
      y: inches(1),
      w: inches(4),
      h: inches(1),
      text: 'plain horizontal text body',
    });
    const svg = renderSlideToSvg(pres, slide, { textLayout: 'svg' });
    expect(svg).not.toContain('transform="rotate(');
    // The body lays out as a single left-anchored column.
    expect(new Set(textXs(svg)).size).toBe(1);
  });
});

describe('centered anchor rendering', () => {
  it('moves the text block without changing paragraph alignment in both rendering modes', async () => {
    const { pres, slide } = await blankSlide();
    const box = addSlideTextBox(slide, {
      x: inches(1),
      y: inches(1),
      w: inches(4),
      h: inches(2),
      text: 'Long line\nA',
    });
    const original = textXs(renderSlideToSvg(pres, slide, { textLayout: 'svg' }));
    setShapeTextAnchor(box, 'top', { centered: true });
    const svg = renderSlideToSvg(pres, slide, { textLayout: 'svg' });
    const centered = textXs(svg);
    expect(centered[0]).toBeGreaterThan(original[0]!);
    expect(shapeTextAnchorOffset(pres, box).x).toBeCloseTo(centered[0]! - original[0]!, 1);
    expect(centered[1]).toBe(centered[0]);
    expect(
      attrsOf(svg, 'text')
        .filter((a) => a['text-anchor'])
        .map((a) => a['text-anchor']),
    ).toEqual(['start', 'start']);
    expect(renderSlideToSvg(pres, slide, { textLayout: 'foreignObject' })).toContain(
      `translate:${shapeTextAnchorOffset(pres, box).x}px 0px;`,
    );
    setShapeTextAnchor(box, 'top', { centered: false });
    expect(textXs(renderSlideToSvg(pres, slide, { textLayout: 'svg' }))).toEqual(original);
  });
});
