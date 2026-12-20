import { describe, expect, it } from 'vitest';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import {
  addBlankSlide, addSlideTextBox, createPresentation, emu, getShapeTextWarp, getSlideShapes,
  getSlides, getSlideXmlString, loadPresentation, savePresentation
} from '@quirekit/office-kit-pptx';
import { renderSlideToSvg } from '../../preview/src/index.ts';

/**
 * Builds an external-style file. Use a different namespace prefix and reversed
 * guide and attribute order to catch dependence on serializer spelling.
 * @param offset - Horizontal offset of the lower boundary.
 * @param preset - Preset under test.
 * @returns Presentation with the authored XML.
 */
async function readWarp(offset: number, preset = 'textWave1') {
  const deck = createPresentation();
  addSlideTextBox(addBlankSlide(deck), { x: emu(0), y: emu(0), w: emu(4000000), h: emu(1200000), text: 'Wave' });
  const zip = unzipSync(await savePresentation(deck));
  const part = 'ppt/slides/slide1.xml';
  const warp = '<g:prstTxWarp xmlns:g="http://schemas.openxmlformats.org/drawingml/2006/main" prst="' + preset + '">'
    + (preset === 'textWave1' ? '<g:avLst><g:gd fmla="val ' + offset + '" name="adj2"/><g:gd fmla="val 10000" name="adj1"/></g:avLst>' : '<g:avLst/>')
    + '</g:prstTxWarp>';
  const xml = strFromU8(zip[part]!).replace(/<a:bodyPr([^>]*?)\s*(\/?)>/u, (_, attrs, closed) =>
    '<a:bodyPr' + attrs + '>' + warp + (closed ? '</a:bodyPr>' : ''));
  expect(xml).toContain(warp);
  zip[part] = strToU8(xml);
  return loadPresentation(zipSync(zip));
}

describe('WordArt source and projected previews', () => {
  it('distinguishes adj2 with no mutation of the stored file', async () => {
    const results: string[] = [];
    for (const adj2 of [-8000, 8000]) {
      const deck = await readWarp(adj2);
      const slide = getSlides(deck)[0]!;
      const xml = getSlideXmlString(slide);
      const expected = { preset: 'textWave1', adjustments: { adj1: 10000, adj2 } };
      expect(getShapeTextWarp(getSlideShapes(slide)[0]!)).toEqual(expected);
      const svg = renderSlideToSvg(deck, slide, { wordArt: true, textLayout: 'svg' });
      expect(svg).toContain('data-pptx-warp="textWave1"');
      expect(svg).not.toMatch(/NaN|Infinity/u);
      results.push(/transform="matrix\(([^)]+)\)"/u.exec(svg)![1]!);
      expect(getSlideXmlString(slide)).toBe(xml);
      const reopened = await loadPresentation(await savePresentation(deck));
      expect(getShapeTextWarp(getSlideShapes(getSlides(reopened)[0]!)[0]!)).toEqual(expected);
    }
    expect(results[0]).not.toBe(results[1]);
  });

  it('passes actual ink metrics from the slide measurer through the preview', async () => {
    const deck = await readWarp(0);
    const slide = getSlides(deck)[0]!;
    const matrix = (inkAscentPx: number) => {
      const svg = renderSlideToSvg(deck, slide, { wordArt: true, textLayout: 'svg',
        measureText: () => ({ widthPx: 22, inkAscentPx, inkDescentPx: 0 }) });
      return /data-pptx-warp="textWave1".*?matrix\(([^)]+)\)/su.exec(svg)![1]!.split(' ').map(Number);
    };
    expect(matrix(10)[3]!).toBeCloseTo(2 * matrix(20)[3]!);
  });

  it('offsets the rendered baseline in the normal direction on an arch', async () => {
    const deck = await readWarp(0, 'textArchUp');
    const svg = renderSlideToSvg(deck, getSlides(deck)[0]!, { wordArt: true, textLayout: 'svg',
      measureText: () => ({ widthPx: 1 }) });
    const match = /data-pptx-warp="textArchUp".*?matrix\(([^)]+)\)" font-size="([^"]+)"/su.exec(svg)!;
    const baseline = Number(match[1]!.split(' ')[5]);
    expect(baseline - 4.8).toBeCloseTo(Number(match[2]) * 0.19, 1);
  });

  it('projects supplied quadratic outlines and keeps the text fallback atomic', async () => {
    const deck = await readWarp(3200);
    const slide = getSlides(deck)[0]!;
    const render = (missing: string) => renderSlideToSvg(deck, slide, { wordArt: true, textLayout: 'svg',
      wordArtOutline: ({ text, width }) => text === missing ? undefined : [
        { kind: 'move-to', point: { x: 0, y: 0 } },
        { kind: 'quadratic-curve-to', control: { x: width / 2, y: -40 }, point: { x: width, y: 0 } },
        { kind: 'close-path' }
      ] });
    const svg = render('');
    expect(svg).toContain('aria-label="Wave"');
    // Overlapping projected bounds can share one fill. Keep all four original quadratic contours.
    const data = Array.from(svg.matchAll(/data-pptx-warp-outline="\d+" d="([^"]+)"/gu), match => match[1]).join("");
    expect(data.match(/M/gu)).toHaveLength(4);
    for (const glyph of data.split("M").slice(1)) expect(glyph).toMatch(/Q.*Z/u);
    expect(render('a')).not.toContain('data-pptx-warp-outline');
    expect(render('a')).toContain('>W</text>');
    expect(getShapeTextWarp(getSlideShapes(slide)[0]!)?.preset).toBe('textWave1');
  });
});

it('rotates each original outline about its advance on a baseline and falls back as a unit', async () => {
  const deck = await readWarp(0, 'textArchDown');
  const slide = getSlides(deck)[0]!;
  const previous = getSlideXmlString(slide);
  const render = (missing: string, pair: number) => renderSlideToSvg(deck, slide, {
    wordArt: true, textLayout: 'svg',
    measureText: text => ({ widthPx: text === 'Wa' ? pair : 18 * text.length, inkAscentPx: 14, inkDescentPx: 0 }),
    wordArtOutline: ({ text }) => text === missing ? undefined : [
      { kind: 'move-to', point: { x: 1, y: 0 } },
      { kind: 'line-to', point: { x: 8, y: -14 } },
      { kind: 'line-to', point: { x: 12, y: 0 } },
      { kind: 'close-path' }
    ]
  });
  const svg = render('', 34);
  expect(svg).toContain('aria-label="Wave"');
  expect(svg.match(/data-pptx-warp-outline=/gu)).toHaveLength(4);
  expect(svg.match(/d="M1 0L8 -14L12 0Z"/gu)).toHaveLength(4);
  expect(svg).toMatch(/<path [^>]+transform="matrix\(/u);
  expect(svg).not.toEqual(render('', 36));
  expect(render('a', 34)).not.toContain('data-pptx-warp-outline');
  expect(render('a', 34)).toContain('>W</text>');
  expect(getSlideXmlString(slide)).toBe(previous);
});

it('uses the run kerning threshold for the source width of an envelope without changing spaces', async () => {
  const source = await readWarp(0);
  const parts = unzipSync(await savePresentation(source));
  const file = 'ppt/slides/slide1.xml';
  const xml = strFromU8(parts[file]!).replace('>Wave<', '>W A<');
  const draw = async (threshold: number) => {
    parts[file] = strToU8(xml.replace(/<a:r(\s[^>]*)?>.*?<a:t>/u, '<a:r><a:rPr sz="1800" kern="' + threshold + '"/><a:t>'));
    const deck = await loadPresentation(zipSync(parts));
    const pairs: string[] = [];
    const svg = renderSlideToSvg(deck, getSlides(deck)[0]!, {
      wordArt: true, textLayout: 'svg',
      measureText: text => {
        if (text.includes('\u00a0')) pairs.push(text);
        return { widthPx: text === '\u00a0A' ? 35 : 18 * text.length };
      },
      wordArtOutline: () => [
        { kind: 'move-to', point: { x: 0, y: 0 } },
        { kind: 'line-to', point: { x: 8, y: -14 } },
        { kind: 'line-to', point: { x: 15, y: 0 } },
        { kind: 'close-path' }
      ]
    });
    expect(svg).toContain('aria-label="W A"');
    return { pairs, paths: svg.match(/data-pptx-warp-outline="\d+" d="[^"]+"/gu) };
  };
  const off = await draw(0), small = await draw(1801), on = await draw(1800);
  expect(off.pairs).toEqual([]);
  expect(small).toEqual(off);
  expect(on.pairs).toEqual(['W\u00a0', '\u00a0A']);
  expect(on.paths).toHaveLength(2);
  expect(on.paths).not.toEqual(off.paths);
});

it('mirrors the same measured parameter grid on default arcs with available ink metrics', async () => {
  const { placeWarpedGlyphs, warpShapes } = await import('../../preview/src/index.ts');
  const box = { x: 0, y: 0, width: 400, height: 80 };
  const style = { family: '"Arial", sans-serif', size: 24, bold: true, italic: false, fill: '#332211', opacity: 1, stroke: null, strokeWidth: 0 };
  const glyph = { text: 'H', align: 'center' as const, style, width: 18, inkAscent: 17, inkDescent: 0 };
  const row = [glyph, glyph, glyph];
  const upper = warpShapes.textArchUp!;
  const [first, middle, last] = placeWarpedGlyphs([row], box, upper, 'slide');
  expect(first!.x).toBeGreaterThan(182);
  expect(middle!.x).toBeGreaterThan(200);
  expect(middle!.y).toBeCloseTo(24 * 0.22, 1);
  expect(last!.x).toBeGreaterThan(217);
  const guide = { ...upper, source: { preset: 'textArchUp', adjustments: { adj: 10800000 } } };
  expect(placeWarpedGlyphs([row], box, guide, 'slide')[1]!.x).toBeCloseTo(200, 2);
  expect(placeWarpedGlyphs([row], box, upper)[1]!.x).toBeCloseTo(200, 2);
  const lower = placeWarpedGlyphs([row], box, warpShapes.textArchDown!, 'slide')[1]!;
  // Mirror the baseline point before applying the two oppositely tilted normal offsets.
  expect(lower.x - lower.matrix[2] * 24 * 0.22).toBeCloseTo(middle!.x - middle!.matrix[2] * 24 * 0.22, 6);
  const bare = { text: glyph.text, align: glyph.align, style, width: glyph.width };
  expect(placeWarpedGlyphs([[bare]], box, upper, 'slide')[0]!.x).toBeCloseTo(200, 2);
  const large = { ...glyph, style: { ...style, size: 32 } };
  expect(placeWarpedGlyphs([[large]], box, upper, 'slide')[0]!.y).toBeCloseTo(32 * 0.22 - 4 / 3, 1);
});

it("rounds the three cumulative baselines once in points, including fractional sizes", async () => {
  const { placeWarpedGlyphs, warpShapes } = await import('../../preview/src/index.ts');
  const area = { x: 0, y: 0, width: 380, height: 104 };
  for (const [pt, expected] of [[12, [2.64, 2.24, 1.84]], [13, [2.86, 2.26, 2.66]], [18.5, [3.57, 3.37, 3.17]]] as const) {
    const style = { family: '"Arial", sans-serif', size: pt * 4 / 3, bold: true, italic: false, fill: '#333333', opacity: 1, stroke: null, strokeWidth: 0 };
    const row = [{ text: 'H', align: 'center' as const, style, width: 14, inkAscent: 11, inkDescent: 0 }];
    const pos = placeWarpedGlyphs([row, row, row], area, warpShapes.textButton!, 'slide');
    for (const [i, shift] of expected.entries()) expect((pos[i]!.y - i * 52) * 0.75).toBeCloseTo(shift, 2);
  }
});

it('keeps centered button text on all three tracks when the frame width changes', async () => {
  const { placeWarpedGlyphs, warpShapes } = await import('../../preview/src/index.ts');
  const style = { family: '"Arial", sans-serif', size: 13 * 4 / 3, bold: true, italic: false, fill: '#333333', opacity: 1, stroke: null, strokeWidth: 0 };
  const lines = ['FIRST', 'NEXT', 'LAST'].map(text => Array.from(text, char => ({
    text: char, align: 'center' as const, style, width: 12, inkAscent: 12, inkDescent: 0
  })));
  const button = warpShapes.textButton!;
  for (const width of [469, 470, 471]) {
    const frame = { x: 0, y: 0, width, height: 92 };
    const glyphs = placeWarpedGlyphs(lines, frame, button, 'slide');
    // Symmetric advances isolate the path midpoint from the font's side bearings.
    for (const [first, last] of [[0, 4], [5, 8], [9, 12]] as const) {
      const center = (glyphs[first]!.x + glyphs[last]!.x) / 2;
      expect(Math.abs(center - width / 2)).toBeLessThan(1.5);
    }
    const observed = placeWarpedGlyphs(lines, frame, { ...button, omitLast: [2] }, 'slide');
    expect(observed.slice(0, 9)).toEqual(glyphs.slice(0, 9));
    expect(glyphs[9]!.x - observed[9]!.x).toBeGreaterThan(4);
  }
});

/** @returns A triangular contour with a tip and two baseline corners. */
function wordArtOutline() {
  return [
    { kind: 'move-to' as const, point: { x: 0, y: 0 } },
    { kind: 'line-to' as const, point: { x: 7, y: -12 } },
    { kind: 'line-to' as const, point: { x: 14, y: 0 } },
    { kind: 'close-path' as const }
  ];
}

it('uses observed ends only on the exact unadjusted frame, with or without contour glyphs', async () => {
  const { createPptxWarpProfile } = await import('../../preview/src/index.ts');
  const deck = await readWarp(0, 'textArchDown');
  const slide = getSlides(deck)[0]!;
  const before = getSlideXmlString(slide);
  const record = { preset: 'textArchDown', width: (4000000 - 2 * 91440) / 9525, height: (1200000 - 2 * 45720) / 9525, omitLast: [0] };
  const profile = createPptxWarpProfile([record]);
  const wrong = createPptxWarpProfile([{ ...record, width: record.width + 1 }]);
  const options = {
    wordArt: true,
    textLayout: 'svg' as const,
    measureText: () => ({ widthPx: 14, inkAscentPx: 14, inkDescentPx: 0, approximate: false })
  };
  const standard = renderSlideToSvg(deck, slide, options);
  expect(renderSlideToSvg(deck, slide, { ...options, wordArtProfile: wrong })).toBe(standard);
  expect(renderSlideToSvg(deck, slide, { ...options, wordArtProfile: profile })).not.toBe(standard);
  const ink = renderSlideToSvg(deck, slide, { ...options, wordArtOutline, wordArtProfile: profile });
  expect(ink).toContain('data-pptx-warp-outline');
  expect(ink).not.toBe(renderSlideToSvg(deck, slide, { ...options, wordArtOutline }));
  expect(getSlideXmlString(slide)).toBe(before);
  expect(() => createPptxWarpProfile([record, record])).toThrow(/Duplicate/u);
  for (const omitLast of [[-1], [0, 0], [6], [0.1], ['0']]) {
    expect(() => createPptxWarpProfile([{ ...record, omitLast }])).toThrow();
  }
});

it('knocks out overlaps only inside a continuous line with the same effective ink', async () => {
  const source = await readWarp(0, 'textRingInside');
  const parts = unzipSync(await savePresentation(source));
  const file = 'ppt/slides/slide1.xml', original = strFromU8(parts[file]!);
  /** @param suffix - Second run properties. @param gap - Intervening paragraph markup. @returns Rendered SVG. */
  async function paint(suffix = '', gap = '') {
    parts[file] = strToU8(original.replace(/<a:r(?:\s[^>]*)?>.*?<\/a:r>/u,
      '<a:r><a:rPr sz="2800"/><a:t>OFFIC</a:t></a:r>' + gap + '<a:r><a:rPr sz="2800" ' + suffix + '/><a:t>E ART</a:t></a:r>'));
    const deck = await loadPresentation(zipSync(parts));
    return renderSlideToSvg(deck, getSlides(deck)[0]!, { wordArt: true, textLayout: 'svg',
      measureText: () => ({ widthPx: 20 }),
      wordArtOutline: () => [
        { kind: 'move-to', point: { x: 0, y: 0 } }, { kind: 'line-to', point: { x: 0, y: -15 } },
        { kind: 'line-to', point: { x: 20, y: -15 } }, { kind: 'line-to', point: { x: 20, y: 0 } }, { kind: 'close-path' }
      ]
    });
  }
  const combined = await paint();
  expect(combined).toContain('aria-label="OFFICE ART"');
  expect(combined.match(/data-pptx-warp-outline=/gu)).toHaveLength(1);
  expect(combined).toContain('fill-rule="evenodd"');
  expect(combined.match(/data-pptx-warp-outline="0" d="([^"]+)"/u)?.[1]?.match(/M/gu)).toHaveLength(9);
  for (const svg of [await paint('i="1"'), await paint('u="sng"'), await paint('', '</a:p><a:p>')]) {
    expect(svg.match(/data-pptx-warp-outline=/gu)?.length).toBeGreaterThan(1);
  }
});

it('uses both complete sample grids for inner rings unless an endpoint was explicitly measured', async () => {
  const deck = await readWarp(0, 'textRingInside');
  const slide = getSlides(deck)[0]!;
  const before = getSlideXmlString(slide);
  const options = {
    wordArt: true,
    textLayout: 'svg' as const,
    measureText: () => ({ widthPx: 14, inkAscentPx: 14, inkDescentPx: 0, approximate: false }),
    wordArtOutline
  };
  const ink = renderSlideToSvg(deck, slide, options);
  expect(ink).toContain('data-pptx-warp-outline');
  expect(ink).toBe(renderSlideToSvg(deck, slide, { ...options, wordArtProfile: () => [] }));
  for (const edge of [0, 1]) {
    expect(ink).not.toBe(renderSlideToSvg(deck, slide, { ...options, wordArtProfile: () => [edge] }));
  }
  expect(getSlideXmlString(slide)).toBe(before);
});
