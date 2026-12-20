// A run's own outline, shadow and glow, as the preview paints them.

import { describe, expect, it } from 'vitest';
import {
  addBlankSlide,
  addSlideTextBox,
  createPresentation,
  inches,
  setShapeReflection,
  setShapeRotation,
  setShapeTextFormat,
  setShapeParagraphs,
  savePresentation,
  loadPresentation,
  getSlides,
} from '@quirekit/office-kit-pptx';
import { renderSlideToSvg } from '../../preview/src/index.ts';

const deck = (format: Parameters<typeof setShapeTextFormat>[1]) => {
  const pres = createPresentation();
  const slide = addBlankSlide(pres);
  const shape = addSlideTextBox(slide, {
    x: inches(1),
    y: inches(1),
    w: inches(4),
    h: inches(1),
    text: 'Styled 文字',
  });
  setShapeTextFormat(shape, { size: 40, ...format });
  return { pres, slide, shape };
};

it('mirrors the local label without rotating text twice inside a rotated shape', () => {
  const { pres, slide, shape } = deck({});
  setShapeRotation(shape, 30);
  setShapeReflection(shape, { scaleY: -1, angleDeg: 90 });
  const svg = renderSlideToSvg(pres, slide, { textLayout: 'svg' });
  const label = /data-pptx-reflection="1"[^>]*>.*?<use href="#([^"]+)"/s.exec(svg)?.[1];
  expect(label).toBeTruthy();
  // The reflection already inherits the shape transform. Only reference the unrotated label.
  expect(svg).toContain(`<g id="${label}">`);
  expect(svg.match(/rotate\(30 /g)).toHaveLength(2);
});

describe('renderSlideToSvg: character-level effects', () => {
  it('keeps adjacent runs with different baseline offsets separate', () => {
    const pres = createPresentation();
    const slide = addBlankSlide(pres);
    const shape = addSlideTextBox(slide, {
      x: inches(1),
      y: inches(1),
      w: inches(4),
      h: inches(1),
      text: '',
    });
    setShapeParagraphs(shape, [
      {
        runs: [
          { text: 'A', format: { size: 30, baseline: 0.1 } },
          { text: 'B', format: { size: 30, baseline: 0.5 } },
        ],
      },
    ]);
    const svg = renderSlideToSvg(pres, slide, { textLayout: 'svg' });
    expect(svg).toContain('baseline-shift="4">A</tspan>');
    expect(svg).toContain('baseline-shift="20">B</tspan>');
  });

  it.each([0.1, 0.5, -0.1, -0.5])(
    'preserves baseline offset %s after save/load',
    async (baseline) => {
      const { pres } = deck({ baseline });
      const loaded = await loadPresentation(await savePresentation(pres));
      const slide = getSlides(loaded)[0]!;
      // Offsets are fractions of the authored font size, before script shrinking.
      const offsetPx = 40 * (96 / 72) * baseline;
      expect(renderSlideToSvg(loaded, slide)).toContain(`vertical-align:${offsetPx.toFixed(2)}px`);
      expect(renderSlideToSvg(loaded, slide)).toContain('font-size:34.67px');
      expect(renderSlideToSvg(loaded, slide, { textLayout: 'svg' })).toContain(
        `baseline-shift="${offsetPx.toFixed(2)}"`,
      );
    },
  );

  it('strokes the glyphs behind their fill', () => {
    const { pres, slide } = deck({ outline: { color: '#FF0000', widthEmu: 19050 } });
    const svg = renderSlideToSvg(pres, slide);

    // 19050 EMU = 2px at 96 DPI.
    expect(svg).toContain('-webkit-text-stroke:2.00px #FF0000');
    expect(svg).toContain('paint-order:stroke fill');
  });

  it('places the shadow at the stated angle and distance', () => {
    const { pres, slide } = deck({
      shadow: { color: '#000000', blurEmu: 0, offsetEmu: 95250, angleDeg: 0 },
    });
    const svg = renderSlideToSvg(pres, slide);

    // 95250 EMU = 10px, straight to the right (0° is 3 o'clock).
    expect(svg).toContain('text-shadow:10.00px 0.00px 0.00px #000000');
  });

  it('folds an effect’s alpha into the CSS color, which has no opacity of its own', () => {
    const { pres, slide } = deck({
      shadow: { color: '#112233', blurEmu: 0, offsetEmu: 0, angleDeg: 0, opacity: 0.25 },
    });

    expect(renderSlideToSvg(pres, slide)).toContain('rgba(17,34,51,0.250)');
  });

  it('draws a glow as a centred halo, ahead of the shadow layer', () => {
    const { pres, slide } = deck({
      glow: { color: '#00FF00', radiusEmu: 47625 },
      shadow: { color: '#000000', blurEmu: 0, offsetEmu: 0, angleDeg: 0 },
    });
    const svg = renderSlideToSvg(pres, slide);

    expect(svg).toContain('text-shadow:0 0 5.00px #00FF00,0.00px 0.00px 0.00px #000000');
  });

  it('paints nothing extra for a run that states no effects', () => {
    const { pres, slide } = deck({});
    const svg = renderSlideToSvg(pres, slide);

    expect(svg).not.toContain('text-shadow');
    expect(svg).not.toContain('text-stroke');
  });

  it('strokes the glyphs in the SVG text path too, where CSS does not reach', () => {
    const { pres, slide } = deck({ outline: { color: '#FF0000', widthEmu: 19050 } });
    const svg = renderSlideToSvg(pres, slide, { textLayout: 'svg' });

    expect(svg).toContain('stroke="#FF0000"');
    expect(svg).toContain('paint-order="stroke fill"');
  });
});

it('preserves adjacent character outline colors and widths after saving and loading', async () => {
  const pres = createPresentation();
  const slide = addBlankSlide(pres);
  const shape = addSlideTextBox(slide, {
    x: inches(1),
    y: inches(1),
    w: inches(4),
    h: inches(1),
    text: '',
  });
  setShapeParagraphs(shape, [
    {
      runs: [
        { text: 'A', format: { outline: { color: '#FF0000', widthEmu: 9525 } } },
        { text: 'B', format: { outline: { color: '#0000FF', widthEmu: 9525 } } },
        { text: 'C', format: { outline: { color: '#0000FF', widthEmu: 28575 } } },
        { text: 'D' },
      ],
    },
  ]);
  const loaded = await loadPresentation(await savePresentation(pres));
  const svg = renderSlideToSvg(loaded, getSlides(loaded)[0]!, { textLayout: 'svg' });
  for (const [text, color, width] of [
    ['A', '#FF0000', '1'],
    ['B', '#0000FF', '1'],
    ['C', '#0000FF', '3'],
  ]) {
    const attrs = svg.match(new RegExp(`<tspan([^>]*)>${text}</tspan>`))?.[1];
    expect(attrs).toContain(`stroke="${color}"`);
    expect(attrs).toContain(`stroke-width="${width}"`);
  }
  const plain = svg.match(/<tspan([^>]*)>D<\/tspan>/)?.[1];
  expect(plain).toBeDefined();
  expect(plain).not.toContain('stroke=');
});

it('preserves double strikethrough in browser and SVG previews after round-trip', async () => {
  const { pres } = deck({ strike: 'dblStrike', underline: 'sng', color: '#123456' });
  const loaded = await loadPresentation(await savePresentation(pres));
  const slide = getSlides(loaded)[0]!;
  expect(renderSlideToSvg(loaded, slide)).toContain('text-decoration:line-through double');
  const svg = renderSlideToSvg(loaded, slide, { textLayout: 'svg' });
  const lines = [...svg.matchAll(/<line [^>]*stroke="#123456"[^>]*\/>/g)];
  expect(lines).toHaveLength(2);
  expect(svg).toContain('text-decoration="underline"');
  expect(svg).not.toContain('line-through');
  const ys = lines.map((line) => Number(line[0].match(/y1="([^"]+)"/)?.[1]));
  expect(ys[1]).toBeGreaterThan(ys[0]!);
});
