// Unit tests for `renderSlideToSvg` — exercised via in-memory decks built
// from the public API, loaded from the same blank.pptx fixture used across
// the rest of the test suite.
//
// Import pattern follows test/text-layout.test.ts: import from the package
// source directly (not the built dist) so vitest resolves TypeScript.

import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  addSlide,
  addSlideChart,
  addSlideLine,
  addSlideImage,
  addSlideShape,
  addSlideTable,
  addSlideTextBox,
  findSlideLayout,
  findSlidePlaceholder,
  getSlides,
  groupShapes,
  inches,
  loadPresentation,
  moveSlide,
  type PatternPreset,
  savePresentation,
  setShapeClickAction,
  setShapeFill,
  setShapeFlip,
  setShapeGradientFill,
  setShapeHyperlink,
  setShapePatternFill,
  setShapeRotation,
  setShapeRunFormat,
  setShapeStrokeArrow,
  setShapeText,
} from '../src/api/index.ts';
import { readZip, writeZip } from '../src/internal/opc/index.ts';
import { renderSlideToSvg } from '../../preview/src/index.ts';
import { buildPng } from './lib/build-png.ts';
import { attrsOf, countTags, textContentOf } from './lib/svg-query.ts';

const fixturePath = fileURLToPath(new URL('./fixtures/minimal/blank.pptx', import.meta.url));

const loadBlank = async () => loadPresentation(await readFile(fixturePath));

const blankSlide = async () => {
  const pres = await loadBlank();
  const layout = findSlideLayout(pres, 'Blank');
  if (!layout) throw new Error('Blank layout not found');
  const slide = addSlide(pres, { layout });
  return { pres, slide };
};

describe('renderSlideToSvg', () => {
  it('root <svg> has a viewBox matching the slide dimensions', async () => {
    const { pres, slide } = await blankSlide();
    const svg = renderSlideToSvg(pres, slide);
    const svgAttrs = attrsOf(svg, 'svg');
    expect(svgAttrs).toHaveLength(1);
    // blank.pptx is 4:3 (9144000 × 6858000 EMU → 960 × 720 CSS-px at 9525 EMU/px).
    expect(svgAttrs[0]!.viewBox).toMatch(/^0 0 960\.00 720\.00$/);
  });

  it('preset roundRect shape with solid fill carries that fill color', async () => {
    const { pres, slide } = await blankSlide();
    const shape = addSlideShape(slide, {
      preset: 'roundRect',
      x: inches(1),
      y: inches(1),
      w: inches(2),
      h: inches(1),
    });
    setShapeFill(shape, '#FF0000');
    const svg = renderSlideToSvg(pres, slide);
    expect(svg).toMatch(/fill="#[Ff][Ff]0+"/);
  });

  it('gradient fill emits a <linearGradient> def that the shape references', async () => {
    const { pres, slide } = await blankSlide();
    const shape = addSlideShape(slide, {
      preset: 'rect',
      x: inches(1),
      y: inches(1),
      w: inches(3),
      h: inches(2),
    });
    setShapeGradientFill(shape, {
      stops: [
        { offset: 0, color: '#0000FF' },
        { offset: 1, color: '#FF0000' },
      ],
      angleDeg: 0,
    });
    const svg = renderSlideToSvg(pres, slide);
    expect(countTags(svg, 'linearGradient')).toBeGreaterThan(0);
    expect(svg).toContain('url(#');
  });

  // Scoped to the <pattern> tile's own body, not the whole SVG — counting
  // every <path> in the document would also catch unrelated shape geometry
  // or defs, making the assertion pass or fail for the wrong reason.
  const pathCountInPattern = (svg: string): number => {
    const m = /<pattern[^>]*>([\s\S]*?)<\/pattern>/.exec(svg);
    if (!m) throw new Error('no <pattern> element found');
    return (m[1]!.match(/<path/g) ?? []).length;
  };

  it('pattern fill emits a <pattern> def that the shape references', async () => {
    const { pres, slide } = await blankSlide();
    const shape = addSlideShape(slide, {
      preset: 'rect',
      x: inches(1),
      y: inches(1),
      w: inches(3),
      h: inches(2),
    });
    setShapePatternFill(shape, { preset: 'pct50', foreground: '#000000', background: '#FFFFFF' });
    const svg = renderSlideToSvg(pres, slide);
    expect(countTags(svg, 'pattern')).toBeGreaterThan(0);
    expect(svg).toContain('url(#');
    // pct50 is LibreOffice's substitution for this fill: a dense 45°/135°
    // crosshatch (two diagonal <path> line families), not a dot/checker screen.
    expect(pathCountInPattern(svg)).toBe(2);
  });

  it('pattern fill density scales with the pct preset', async () => {
    const render = async (preset: PatternPreset): Promise<string> => {
      const { pres, slide } = await blankSlide();
      const shape = addSlideShape(slide, {
        preset: 'rect',
        x: inches(1),
        y: inches(1),
        w: inches(2),
        h: inches(2),
      });
      setShapePatternFill(shape, { preset, foreground: '#000000', background: '#FFFFFF' });
      return renderSlideToSvg(pres, slide);
    };
    const tileSize = (svg: string): number => {
      const m = /<pattern[^>]*\bwidth="([\d.]+)"/.exec(svg);
      if (!m) throw new Error('no <pattern> tile found');
      return Number(m[1]);
    };
    const svg5 = await render('pct5');
    const svg50 = await render('pct50');
    // Below ~30% density: a single sparse diagonal hatch. At/above it: a full
    // crosshatch with a tighter pitch — both the direction count and the tile
    // (pitch) shrink as density rises.
    expect(pathCountInPattern(svg5)).toBe(1);
    expect(pathCountInPattern(svg50)).toBe(2);
    expect(tileSize(svg50)).toBeLessThan(tileSize(svg5));
  });

  it('foreignObject mode wraps text body in <foreignObject>', async () => {
    const { pres, slide } = await blankSlide();
    addSlideTextBox(slide, {
      x: inches(1),
      y: inches(1),
      w: inches(4),
      h: inches(1),
      text: 'hello world',
    });
    const svg = renderSlideToSvg(pres, slide, { textLayout: 'foreignObject' });
    expect(countTags(svg, 'foreignObject')).toBeGreaterThan(0);
  });

  it('foreignObject mode: wavy underline + strikethrough keeps the strikethrough solid', async () => {
    // CSS text-decoration-style applies to the WHOLE underline+line-through
    // shorthand, so naively combining them would wave the strikethrough too —
    // the reference desktop app always draws it solid regardless of underline style.
    const { pres, slide } = await blankSlide();
    const box = addSlideTextBox(slide, {
      x: inches(1),
      y: inches(1),
      w: inches(4),
      h: inches(1),
      text: 'both',
    });
    setShapeRunFormat(box, 0, 0, { strike: true, underline: 'wavy' });
    const svg = renderSlideToSvg(pres, slide, { textLayout: 'foreignObject' });
    // The outer span (whatever other styling it carries) must NOT declare
    // underline at all, and the solid line-through must not share a
    // text-decoration-style:wavy declaration with it.
    expect(svg).toContain('text-decoration:line-through');
    expect(svg).not.toContain('text-decoration:underline line-through');
    // A nested inner span carries just the wavy underline.
    expect(svg).toContain(
      '<span style="text-decoration:underline;text-decoration-style:wavy">both</span>',
    );
  });

  it.each([
    ['dbl', 'text-decoration-style:double'],
    ['dotted', 'background-image:url('],
    ['dash', 'background-image:url('],
    ['heavy', 'text-decoration-thickness:0.1em'],
    ['dotDash', 'background-image:url('],
    ['wavyDbl', 'background-image:url('],
  ])('foreignObject preserves the %s underline appearance', async (underline, css) => {
    const { pres, slide } = await blankSlide();
    const box = addSlideTextBox(slide, {
      x: inches(1),
      y: inches(1),
      w: inches(4),
      h: inches(1),
      text: 'both',
    });
    setShapeRunFormat(box, 0, 0, { strike: true, underline });
    const svg = renderSlideToSvg(pres, slide, { textLayout: 'foreignObject' });
    expect(svg).toContain(css);
    expect(svg).toContain('text-decoration:line-through');
    expect(svg).not.toContain('text-decoration:underline line-through');
  });

  it('foreignObject words-only underline leaves spaces undecorated', async () => {
    const { pres, slide } = await blankSlide();
    const box = addSlideTextBox(slide, {
      x: inches(1),
      y: inches(1),
      w: inches(4),
      h: inches(1),
      text: 'one two',
    });
    setShapeRunFormat(box, 0, 0, { underline: 'words' });
    const svg = renderSlideToSvg(pres, slide, { textLayout: 'foreignObject' });
    expect(svg).toContain(
      '<span style="text-decoration:underline">one</span> <span style="text-decoration:underline">two</span>',
    );
  });

  it('foreignObject mode applies the OOXML kerning threshold per run', async () => {
    const render = async (
      size: number,
      kern: number | undefined,
      textLayout: 'foreignObject' | 'svg',
    ): Promise<string> => {
      const { pres, slide } = await blankSlide();
      const box = addSlideTextBox(slide, {
        x: inches(1),
        y: inches(1),
        w: inches(5),
        h: inches(2),
        text: 'AV',
      });
      setShapeRunFormat(box, 0, 0, { size, ...(kern === undefined ? {} : { kern }) });
      return renderSlideToSvg(pres, slide, { textLayout });
    };

    // The reference desktop app's 1/100pt threshold is inclusive at the boundary.
    expect(await render(10, 1200, 'foreignObject')).toContain('font-kerning:none');
    expect(await render(12, 1200, 'foreignObject')).toContain('font-kerning:normal');
    expect(await render(12, 0, 'foreignObject')).toContain('font-kerning:none');
    expect(await render(12, undefined, 'foreignObject')).not.toContain('font-kerning:');

    expect(await render(10, 1200, 'svg')).toContain('font-kerning="none"');
    expect(await render(12, 1200, 'svg')).toContain('font-kerning="normal"');
    expect(await render(12, 0, 'svg')).toContain('font-kerning="none"');
    expect(await render(12, undefined, 'svg')).toContain('font-kerning="normal"');
  });

  it('svg text mode emits <text> containing the run text and no <foreignObject>', async () => {
    const { pres, slide } = await blankSlide();
    addSlideTextBox(slide, {
      x: inches(1),
      y: inches(1),
      w: inches(4),
      h: inches(1),
      text: 'hello svg',
    });
    const svg = renderSlideToSvg(pres, slide, { textLayout: 'svg' });
    expect(countTags(svg, 'foreignObject')).toBe(0);
    expect(countTags(svg, 'text')).toBeGreaterThan(0);
    expect(svg).toContain('hello svg');
  });

  it('svg text mode: bold + explicit color from setShapeRunFormat appear in output', async () => {
    const { pres, slide } = await blankSlide();
    const box = addSlideTextBox(slide, {
      x: inches(1),
      y: inches(1),
      w: inches(4),
      h: inches(1),
      text: 'styled text',
    });
    setShapeText(box, 'styled text');
    setShapeRunFormat(box, 0, 0, { bold: true, color: '#CC0000' });
    const svg = renderSlideToSvg(pres, slide, { textLayout: 'svg' });
    expect(svg).toContain('font-weight="700"');
    expect(svg).toMatch(/fill="#[Cc][Cc]0+0+"/);
  });

  it('keeps a selected text link off the surrounding object', async () => {
    const { pres, slide } = await blankSlide();
    const shape = addSlideTextBox(slide, {
      x: inches(1),
      y: inches(1),
      w: inches(4),
      h: inches(1),
      text: 'Before link after',
    });
    setShapeHyperlink(shape, 'https://selected.example', undefined, {
      range: { start: 7, end: 11 },
    });
    const svg = renderSlideToSvg(pres, slide);
    const links = attrsOf(svg, 'a').filter((a) => a.href === 'https://selected.example');
    expect(links).toHaveLength(1);
  });

  it('renders escaped picture link descriptions after saved reload', async () => {
    const { pres, slide } = await blankSlide();
    const picture = addSlideImage(slide, buildPng(2, 2, [40, 80, 120]), {
      x: inches(1),
      y: inches(1),
      w: inches(2),
      h: inches(1),
    });
    setShapeClickAction(
      picture,
      { kind: 'url', url: 'https://example.com' },
      { tooltip: '資料 <日本語> & English' },
    );
    const loaded = await loadPresentation(await savePresentation(pres));
    const svg = renderSlideToSvg(loaded, getSlides(loaded)[0]!);
    expect(svg).toContain('<title>資料 &lt;日本語&gt; &amp; English</title>');
    expect(svg).toContain('href="https://example.com"');
  });

  it('addSlideImage: emits <image> element with a data: URL href', async () => {
    const { pres, slide } = await blankSlide();
    const pngBytes = buildPng(4, 4, [255, 128, 0]);
    addSlideImage(slide, pngBytes, {
      x: inches(1),
      y: inches(1),
      w: inches(2),
      h: inches(2),
    });
    const svg = renderSlideToSvg(pres, slide);
    expect(countTags(svg, 'image')).toBeGreaterThan(0);
    const imageAttrs = attrsOf(svg, 'image');
    const hasDataUrl = imageAttrs.some((a) =>
      (a['href'] ?? a['xlink:href'] ?? '').startsWith('data:'),
    );
    expect(hasDataUrl).toBe(true);
  });

  it('addSlideTable: emits cell rects for every cell in the grid', async () => {
    const { pres, slide } = await blankSlide();
    addSlideTable(slide, {
      x: inches(1),
      y: inches(1),
      w: inches(6),
      h: inches(3),
      rows: [
        ['A', 'B', 'C'],
        ['D', 'E', 'F'],
      ],
    });
    const svg = renderSlideToSvg(pres, slide);
    // Each of the 6 cells gets at minimum one <rect> for its background, plus
    // one for the slide background = at least 7 rects total.
    expect(countTags(svg, 'rect')).toBeGreaterThanOrEqual(7);
  });

  it('overlapping (non-stacked) area chart: first-authored series paints on top, fill AND stroke', async () => {
    // The reference desktop app and LibreOffice always keep the first-authored series in front
    // for an overlapping area chart, so a taller front series fully occludes
    // a shorter one behind it — both its fill AND its outline stroke, since
    // each series paints as one atomic unit back-to-front.
    const { pres, slide } = await blankSlide();
    addSlideChart(slide, {
      x: inches(1),
      y: inches(1),
      w: inches(6),
      h: inches(4),
      spec: {
        kind: 'area',
        categories: ['A', 'B', 'C'],
        series: [
          { name: 'Organic', values: [10, 12, 11], color: '#2E75B6' },
          { name: 'Paid', values: [4, 5, 4], color: '#C00000' },
        ],
      },
    });
    const svg = renderSlideToSvg(pres, slide);
    const paintOrder = [
      ...svg.matchAll(
        /<path d="M[^"]*" fill="(#\w+)" stroke="none"\/>|<path d="M[^"]*" fill="none" stroke="(#\w+)"/g,
      ),
    ].map((m) => (m[1] ? `fill:${m[1]}` : `stroke:${m[2]}`));
    // Later elements paint on top in SVG. Both the fill and the stroke of the
    // first-authored series (#2E75B6) must be last (topmost) in each pair.
    expect(paintOrder).toEqual([
      'fill:#C00000',
      'fill:#2E75B6',
      'stroke:#C00000',
      'stroke:#2E75B6',
    ]);
  });

  it('bar chart: renders plot geometry and carries no data-pptx-fallback', async () => {
    const { pres, slide } = await blankSlide();
    addSlideChart(slide, {
      spec: {
        kind: 'bar',
        categories: ['X', 'Y'],
        series: [{ name: 'S', values: [10, 20] }],
      },
      x: inches(1),
      y: inches(1),
      w: inches(5),
      h: inches(3),
    });
    const svg = renderSlideToSvg(pres, slide);
    // A rendered bar chart contains rect elements for the bars.
    expect(countTags(svg, 'rect')).toBeGreaterThan(1);
    // Placeholder shapes from the Blank layout have no prstGeom and get
    // data-pptx-fallback="custGeom"; assert that the chart itself did not fall back.
    expect(svg).not.toContain('data-pptx-fallback="chart"');
  });

  it('diagonal connector requiring both flips keeps its authored direction', async () => {
    // from is below-and-right of to, so addSlideLine's connector builder sets
    // both flip.horizontal and flip.vertical to encode the diagonal as
    // x1/y1/x2/y2 swaps (see connector-builder.ts). renderShape's shared
    // `transform` string separately carries a flip translate+scale for
    // shapes/pictures — appending that same string to a connector would
    // double-apply the flip and reverse the line back to the opposite
    // diagonal, landing any arrowhead away from its target.
    const { pres, slide } = await blankSlide();
    addSlideLine(slide, {
      from: { x: inches(7), y: inches(5) },
      to: { x: inches(2), y: inches(1) },
    });
    const svg = renderSlideToSvg(pres, slide);
    const m = /<line x1="([\d.]+)" y1="([\d.]+)" x2="([\d.]+)" y2="([\d.]+)"[^>]*\/>/.exec(svg);
    if (!m) throw new Error('no <line> element found');
    const [x1, y1, x2, y2] = m.slice(1).map(Number);
    expect(x1).toBeCloseTo(7 * 96, 0); // 96 CSS px/inch at 96 DPI
    expect(y1).toBeCloseTo(5 * 96, 0);
    expect(x2).toBeCloseTo(2 * 96, 0);
    expect(y2).toBeCloseTo(1 * 96, 0);
    // No rotation is set, so the (rotation-only) connector transform must be
    // absent — if it carried the flip too, the line would still assert x1/y1
    // as the raw (pre-transform) numbers above but render reversed on screen.
    expect(m[0]).not.toContain('transform=');
  });

  it('line connector with arrow head: emits a <marker> def', async () => {
    const { pres, slide } = await blankSlide();
    const line = addSlideLine(slide, {
      from: { x: inches(1), y: inches(2) },
      to: { x: inches(4), y: inches(2) },
      // A solid stroke color is required for the renderer to emit marker defs.
      color: '#000000',
    });
    setShapeStrokeArrow(line, 'head', { type: 'triangle' });
    const svg = renderSlideToSvg(pres, slide);
    expect(countTags(svg, 'marker')).toBeGreaterThan(0);
  });

  it('setShapeRotation: rotate(...) transform present in output', async () => {
    const { pres, slide } = await blankSlide();
    const shape = addSlideShape(slide, {
      preset: 'rect',
      x: inches(1),
      y: inches(1),
      w: inches(2),
      h: inches(1),
    });
    setShapeRotation(shape, 30);
    const svg = renderSlideToSvg(pres, slide);
    expect(svg).toContain('rotate(');
  });

  // The text overlay is a separate <g transform="rotate(...)"> that
  // immediately wraps the <foreignObject> (the default textLayout mode) —
  // see render-slide.ts's textRotation calculation.
  const textOverlayRotation = (svg: string): number => {
    const m = /rotate\((-?[\d.]+) [\d.]+ [\d.]+\)"><foreignObject/.exec(svg);
    if (!m) throw new Error('no text-overlay rotate() transform found');
    return Number(m[1]);
  };

  it('rotation + flip.vertical: text rotates an extra 180° to stay upright', async () => {
    const { pres, slide } = await blankSlide();
    const shape = addSlideShape(slide, {
      preset: 'rect',
      x: inches(1),
      y: inches(1),
      w: inches(2),
      h: inches(1),
      text: 'Hi',
    });
    setShapeRotation(shape, 30);
    setShapeFlip(shape, { vertical: true });
    const svg = renderSlideToSvg(pres, slide);
    expect(textOverlayRotation(svg)).toBe(210);
  });

  it('rotation + flip.horizontal (no vertical): text keeps the plain rotation', async () => {
    const { pres, slide } = await blankSlide();
    const shape = addSlideShape(slide, {
      preset: 'rect',
      x: inches(1),
      y: inches(1),
      w: inches(2),
      h: inches(1),
      text: 'Hi',
    });
    setShapeRotation(shape, 30);
    setShapeFlip(shape, { horizontal: true });
    const svg = renderSlideToSvg(pres, slide);
    expect(textOverlayRotation(svg)).toBe(30);
  });

  it('setShapeHyperlink: shape is wrapped in an <a> with the href', async () => {
    const { pres, slide } = await blankSlide();
    // setShapeHyperlink requires a <p:txBody> on the shape; use addSlideTextBox
    // which always creates one, rather than a bare addSlideShape.
    const shape = addSlideTextBox(slide, {
      x: inches(1),
      y: inches(1),
      w: inches(2),
      h: inches(1),
      text: 'click me',
    });
    setShapeHyperlink(shape, 'https://example.com');
    const svg = renderSlideToSvg(pres, slide);
    expect(svg).toContain('href="https://example.com"');
  });

  it('preserves runtime show actions for shape and text links', async () => {
    const { pres, slide } = await blankSlide();
    const shape = addSlideTextBox(slide, {
      x: inches(1),
      y: inches(1),
      w: inches(2),
      h: inches(1),
      text: 'Navigate',
    });
    for (const [kind, href] of [
      ['nextSlide', '#pptx-next-slide'],
      ['prevSlide', '#pptx-prev-slide'],
      ['firstSlide', '#pptx-first-slide'],
      ['lastSlide', '#pptx-last-slide'],
      ['endShow', '#pptx-end-show'],
      ['lastSlideViewed', '#pptx-last-slide-viewed'],
    ] as const) {
      setShapeClickAction(shape, { kind });
      expect(renderSlideToSvg(pres, slide)).toContain(`href="${href}"`);
      setShapeClickAction(shape, null);
      setShapeClickAction(shape, { kind }, { range: { start: 0, end: 4 } });
      expect(renderSlideToSvg(pres, slide)).toContain(`href="${href}"`);
      const loaded = await loadPresentation(await savePresentation(pres));
      expect(renderSlideToSvg(loaded, getSlides(loaded)[0]!)).toContain(`href="${href}"`);
      setShapeClickAction(shape, null, { range: { start: 0, end: 4 } });
    }
  });

  it('renders internal slide links using the current presentation order', async () => {
    const { pres, slide } = await blankSlide();
    const target = addSlide(pres, { layout: findSlideLayout(pres, 'Blank')! });
    const shape = addSlideTextBox(slide, {
      x: inches(1),
      y: inches(1),
      w: inches(2),
      h: inches(1),
      text: 'Go to target',
    });
    setShapeClickAction(shape, { kind: 'slide', slide: target });
    expect(renderSlideToSvg(pres, slide)).toContain(`href="#slide-${getSlides(pres).length}"`);
    setShapeClickAction(shape, null);
    setShapeClickAction(shape, { kind: 'slide', slide: target }, { range: { start: 0, end: 2 } });
    expect(renderSlideToSvg(pres, slide)).toContain(`href="#slide-${getSlides(pres).length}"`);
    moveSlide(pres, target, 0);
    expect(renderSlideToSvg(pres, slide)).toContain('href="#slide-1"');
    const reloaded = await loadPresentation(await savePresentation(pres));
    expect(renderSlideToSvg(reloaded, getSlides(reloaded).at(-1)!)).toContain('href="#slide-1"');
  });

  it('shapes carry data-pptx-shape-name for accessibility / DevTools', async () => {
    const { pres, slide } = await blankSlide();
    addSlideShape(slide, {
      preset: 'rect',
      x: inches(1),
      y: inches(1),
      w: inches(2),
      h: inches(1),
      name: 'MyBox',
    });
    const svg = renderSlideToSvg(pres, slide);
    expect(svg).toContain('data-pptx-shape-name="MyBox"');
  });

  it('fallback marker: unrecognised chart kind emits data-pptx-fallback="chart"', async () => {
    // Build a deck with a bar chart, then use the internal OPC zip layer (an
    // internal hook, as permitted by the task brief) to rename the plotted
    // element to something not in the chart reader's KIND_MAP. This exercises
    // the fallback path for chart types the renderer does not yet model.
    const { pres, slide } = await blankSlide();
    addSlideChart(slide, {
      spec: {
        kind: 'bar',
        categories: ['A'],
        series: [{ name: 'S', values: [1] }],
      },
      x: inches(1),
      y: inches(1),
      w: inches(5),
      h: inches(3),
    });
    const bytes = await savePresentation(pres);
    const { entries } = readZip(bytes);
    const enc = new TextEncoder();
    const dec = new TextDecoder();
    const modified = entries.map((e) => {
      if (!e.name.includes('charts/chart')) return e;
      const xml = dec
        .decode(e.data)
        .replace(/<c:barChart\b/g, '<c:unknownPlotChart')
        .replace(/<\/c:barChart>/g, '</c:unknownPlotChart>');
      return { name: e.name, data: enc.encode(xml) };
    });
    const pres2 = await loadPresentation(writeZip(modified));
    const svg = renderSlideToSvg(pres2, getSlides(pres2)[0]!);
    expect(svg).toContain('data-pptx-fallback="chart"');
  });

  it('rendering the same slide twice yields identical SVG strings (determinism)', async () => {
    const { pres, slide } = await blankSlide();
    addSlideShape(slide, {
      preset: 'roundRect',
      x: inches(1),
      y: inches(1),
      w: inches(2),
      h: inches(1),
      text: 'determinism',
    });
    const opts = { textLayout: 'svg' as const };
    expect(renderSlideToSvg(pres, slide, opts)).toBe(renderSlideToSvg(pres, slide, opts));
  });

  // scatter / radar / bubble have no public authoring API (read + render
  // only — plan W4). To exercise their plotters we build a deck with a
  // throwaway bar chart, then swap the chart part's XML via the internal
  // OPC zip layer (the same hook the fallback test above uses).
  const renderInjectedChart = async (chartXml: string): Promise<string> => {
    const { pres, slide } = await blankSlide();
    addSlideChart(slide, {
      spec: { kind: 'bar', categories: ['A'], series: [{ name: 'S', values: [1] }] },
      x: inches(1),
      y: inches(1),
      w: inches(6),
      h: inches(4),
    });
    const bytes = await savePresentation(pres);
    const { entries } = readZip(bytes);
    const enc = new TextEncoder();
    const modified = entries.map((e) =>
      e.name.includes('charts/chart') ? { name: e.name, data: enc.encode(chartXml) } : e,
    );
    const pres2 = await loadPresentation(writeZip(modified));
    return renderSlideToSvg(pres2, getSlides(pres2)[0]!);
  };

  const chartSpaceXml = (chart: string): string =>
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart"
              xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
              xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <c:chart>
    <c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:r><a:t>XY Demo</a:t></a:r></a:p></c:rich></c:tx></c:title>
    ${chart}
    <c:legend><c:legendPos val="b"/></c:legend>
  </c:chart>
</c:chartSpace>`;

  const scatterPlotArea = (scatterStyle: string): string =>
    chartSpaceXml(`
    <c:plotArea>
      <c:layout/>
      <c:scatterChart>
        <c:scatterStyle val="${scatterStyle}"/>
        <c:ser>
          <c:idx val="0"/><c:order val="0"/>
          <c:tx><c:strLit><c:pt idx="0"><c:v>Alpha</c:v></c:pt></c:strLit></c:tx>
          <c:xVal><c:numLit><c:pt idx="0"><c:v>1</c:v></c:pt><c:pt idx="1"><c:v>2</c:v></c:pt><c:pt idx="2"><c:v>3</c:v></c:pt></c:numLit></c:xVal>
          <c:yVal><c:numLit><c:pt idx="0"><c:v>10</c:v></c:pt><c:pt idx="1"><c:v>30</c:v></c:pt><c:pt idx="2"><c:v>20</c:v></c:pt></c:numLit></c:yVal>
        </c:ser>
        <c:axId val="1"/><c:axId val="2"/>
      </c:scatterChart>
      <c:valAx><c:axId val="1"/><c:crossAx val="2"/></c:valAx>
      <c:valAx><c:axId val="2"/><c:crossAx val="1"/></c:valAx>
    </c:plotArea>`);

  it('scatter (marker style): point markers, no connecting line, no fallback, legend present', async () => {
    const svg = await renderInjectedChart(scatterPlotArea('marker'));
    expect(svg).not.toContain('data-pptx-fallback="chart"');
    // One marker per data point (3). Series 0's automatic marker is a
    // diamond (the reference desktop app's auto-marker rotation, shared with line charts),
    // which renders as a <polygon>; markers-only means no plot <path>.
    expect(countTags(svg, 'polygon')).toBeGreaterThanOrEqual(3);
    expect(countTags(svg, 'path')).toBe(0);
    expect(svg).toContain('Alpha');
  });

  it('scatter (lineMarker style): adds a connecting <path> over the markers', async () => {
    const markerOnly = await renderInjectedChart(scatterPlotArea('marker'));
    const lineMarker = await renderInjectedChart(scatterPlotArea('lineMarker'));
    expect(countTags(lineMarker, 'polygon')).toBeGreaterThanOrEqual(3);
    // The connecting polyline is the only <path> source on this slide.
    expect(countTags(lineMarker, 'path')).toBeGreaterThan(countTags(markerOnly, 'path'));
  });

  it('radar (filled): closed series polygon filled at reduced opacity, no fallback', async () => {
    const svg = await renderInjectedChart(
      chartSpaceXml(`
      <c:plotArea>
        <c:layout/>
        <c:radarChart>
          <c:radarStyle val="filled"/>
          <c:ser>
            <c:idx val="0"/><c:order val="0"/>
            <c:tx><c:strLit><c:pt idx="0"><c:v>Alpha</c:v></c:pt></c:strLit></c:tx>
            <c:cat><c:strLit><c:pt idx="0"><c:v>A</c:v></c:pt><c:pt idx="1"><c:v>B</c:v></c:pt><c:pt idx="2"><c:v>C</c:v></c:pt></c:strLit></c:cat>
            <c:val><c:numLit><c:pt idx="0"><c:v>3</c:v></c:pt><c:pt idx="1"><c:v>5</c:v></c:pt><c:pt idx="2"><c:v>2</c:v></c:pt></c:numLit></c:val>
          </c:ser>
          <c:axId val="1"/><c:axId val="2"/>
        </c:radarChart>
        <c:catAx><c:axId val="1"/><c:crossAx val="2"/></c:catAx>
        <c:valAx><c:axId val="2"/><c:crossAx val="1"/></c:valAx>
      </c:plotArea>`),
    );
    expect(svg).not.toContain('data-pptx-fallback="chart"');
    // Rings + the closed series polygon are all <polygon>.
    expect(countTags(svg, 'polygon')).toBeGreaterThan(0);
    expect(svg).toContain('fill-opacity="0.3"');
    expect(svg).toContain('Alpha');
  });

  it('bubble: per-point circles with different radii, no fallback', async () => {
    const svg = await renderInjectedChart(
      chartSpaceXml(`
      <c:plotArea>
        <c:layout/>
        <c:bubbleChart>
          <c:ser>
            <c:idx val="0"/><c:order val="0"/>
            <c:tx><c:strLit><c:pt idx="0"><c:v>Alpha</c:v></c:pt></c:strLit></c:tx>
            <c:xVal><c:numLit><c:pt idx="0"><c:v>1</c:v></c:pt><c:pt idx="1"><c:v>2</c:v></c:pt><c:pt idx="2"><c:v>3</c:v></c:pt></c:numLit></c:xVal>
            <c:yVal><c:numLit><c:pt idx="0"><c:v>10</c:v></c:pt><c:pt idx="1"><c:v>20</c:v></c:pt><c:pt idx="2"><c:v>15</c:v></c:pt></c:numLit></c:yVal>
            <c:bubbleSize><c:numLit><c:pt idx="0"><c:v>1</c:v></c:pt><c:pt idx="1"><c:v>9</c:v></c:pt><c:pt idx="2"><c:v>4</c:v></c:pt></c:numLit></c:bubbleSize>
          </c:ser>
          <c:bubbleScale val="100"/>
          <c:sizeRepresents val="area"/>
          <c:axId val="1"/><c:axId val="2"/>
        </c:bubbleChart>
        <c:valAx><c:axId val="1"/><c:crossAx val="2"/></c:valAx>
        <c:valAx><c:axId val="2"/><c:crossAx val="1"/></c:valAx>
      </c:plotArea>`),
    );
    expect(svg).not.toContain('data-pptx-fallback="chart"');
    const radii = attrsOf(svg, 'circle')
      .map((a) => a['r'])
      .filter((r): r is string => r !== undefined);
    expect(radii.length).toBeGreaterThanOrEqual(3);
    // Area-proportional sizing (sizes 1 / 9 / 4) must yield distinct radii.
    expect(new Set(radii).size).toBeGreaterThan(1);
    expect(svg).toContain('Alpha');
  });
});

// ---------------------------------------------------------------------------
// void reference keeps TypeScript from complaining about the unused import
// while still exercising the export. The real usage is in the fallback test.
void textContentOf;

describe('chart chrome fidelity', () => {
  it('renders no legend when the chart XML authors no <c:legend>', async () => {
    const { pres, slide } = await blankSlide();
    addSlideChart(slide, {
      x: inches(1),
      y: inches(1),
      w: inches(5),
      h: inches(3),
      spec: {
        kind: 'column',
        categories: ['A', 'B'],
        series: [{ name: 'S1', values: [1, 2] }],
      },
    });
    const svg = renderSlideToSvg(pres, slide, { textLayout: 'svg' });
    // addSlideChart writes no <c:legend>, so no legend text may appear.
    expect(textContentOf(svg)).not.toContain('S1');
  });

  it('value axis gets spreadsheet-style headroom above the data max', async () => {
    const { pres, slide } = await blankSlide();
    addSlideChart(slide, {
      x: inches(1),
      y: inches(1),
      w: inches(5),
      h: inches(3),
      spec: {
        kind: 'column',
        categories: ['A', 'B', 'C', 'D'],
        series: [{ name: 'S1', values: [120, 180, 240, 300] }],
      },
    });
    const svg = renderSlideToSvg(pres, slide, { textLayout: 'svg' });
    const text = textContentOf(svg);
    // Data max 300 with a 50-step axis → top tick 350, ticks still every 50.
    expect(text).toContain('350');
    expect(text).toContain('50');
  });
});

describe('grouped shapes', () => {
  // getSlideShapes flattens group descendants into the top-level list while
  // renderShape recurses into groups itself — before the top-level skip,
  // every group child rendered twice (the second copy untransformed, so it
  // sat at the group's internal coordinates).
  it('renders each group child exactly once', async () => {
    const { pres, slide } = await blankSlide();
    const a = addSlideTextBox(slide, {
      x: inches(1),
      y: inches(1),
      w: inches(2),
      h: inches(1),
      text: 'group-child-a',
    });
    const b = addSlideTextBox(slide, {
      x: inches(3),
      y: inches(2.5),
      w: inches(2),
      h: inches(1),
      text: 'group-child-b',
    });
    groupShapes([a, b]);
    const svg = renderSlideToSvg(pres, slide);
    expect(svg.split('group-child-a').length - 1).toBe(1);
    expect(svg.split('group-child-b').length - 1).toBe(1);
  });

  it('renders nested group descendants exactly once', async () => {
    const { pres, slide } = await blankSlide();
    const a = addSlideTextBox(slide, {
      x: inches(1),
      y: inches(1),
      w: inches(2),
      h: inches(1),
      text: 'nested-child-a',
    });
    const b = addSlideTextBox(slide, {
      x: inches(3),
      y: inches(2.5),
      w: inches(2),
      h: inches(1),
      text: 'nested-child-b',
    });
    const inner = groupShapes([a, b]);
    const c = addSlideTextBox(slide, {
      x: inches(6),
      y: inches(1),
      w: inches(2),
      h: inches(1),
      text: 'outer-child-c',
    });
    groupShapes([inner, c]);
    const svg = renderSlideToSvg(pres, slide);
    expect(svg.split('nested-child-a').length - 1).toBe(1);
    expect(svg.split('nested-child-b').length - 1).toBe(1);
    expect(svg.split('outer-child-c').length - 1).toBe(1);
  });
});

describe('master bullet inheritance', () => {
  it('body placeholders inherit the master bodyStyle bullet', async () => {
    const pres = await loadBlank();
    const layout = findSlideLayout(pres, 'Title and Content');
    if (!layout) throw new Error('Title and Content layout not found');
    const slide = addSlide(pres, { layout });
    const body = findSlidePlaceholder(slide, 'body');
    if (!body) throw new Error('body placeholder not found');
    setShapeText(body, 'Inherited bullet line');
    const svg = renderSlideToSvg(pres, slide, { textLayout: 'svg' });
    // The python-pptx master's bodyStyle lvl1 authors buChar="•"; no
    // slide-level bullet exists, so the glyph must come from the cascade.
    expect(textContentOf(svg)).toContain('•');
  });
});
