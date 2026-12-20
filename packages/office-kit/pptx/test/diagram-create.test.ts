import { expect, it } from 'vitest';
import { unzipSync, strFromU8 } from 'fflate';
import { renderSlideToSvg } from '../../preview/src/index.ts';
import {
  createPresentation, addBlankSlide, addSlideSmartArt, editSmartArt, getShapeSmartArt, getSmartArtDrawing, getSlideShapes,
  getSlides, getSlideXmlString, savePresentation, loadPresentation, emu, smartArtLayouts,
} from '@quirekit/office-kit-pptx';

const rect = { x: emu(100000), y: emu(200000), w: emu(7500000), h: emu(4200000) };
const nodes = ['Research', 'R&D', 'Ship', 'Follow up'].map(text => ({ text }));

it('creates editable diagrams with their own model, layout, style, colours and cache', async () => {
  const deck = createPresentation();
  for (const layout of smartArtLayouts) {
    const slide = addBlankSlide(deck);
    const frame = addSlideSmartArt(slide, { ...rect, layout, nodes });
    const first = getShapeSmartArt(frame)!;
    expect(first).toMatchObject({ family: layout, hasDrawing: true, canReflow: true });
    expect(first.nodes.map(n => n.text)).toEqual(nodes.map(n => n.text));
    editSmartArt(frame, { op: 'text', id: first.nodes[1]!.id, text: 'Prototype' });
    expect(getSmartArtDrawing(frame)).toContain('Prototype');
    expect(renderSlideToSvg(deck, slide)).toContain('Prototype');
  }
  const bytes = await savePresentation(deck);
  const files = unzipSync(bytes);
  for (const stem of ['data', 'layout', 'quickStyle', 'colors', 'drawing']) {
    expect(Object.keys(files).filter(key => key.startsWith('ppt/diagrams/' + stem))).toHaveLength(smartArtLayouts.length);
  }
  const rels = strFromU8(files['ppt/slides/_rels/slide1.xml.rels']!);
  for (const type of ['Data', 'Layout', 'QuickStyle', 'Colors', 'Drawing']) expect(rels).toContain('/diagram' + type);
  const reopened = await loadPresentation(bytes);
  getSlides(reopened).forEach((slide, i) => {
    const frame = getSlideShapes(slide)[0]!;
    const info = getShapeSmartArt(frame)!;
    expect(info.family).toBe(smartArtLayouts[i]);
    const ids = info.nodes.map(n => n.id);
    editSmartArt(frame, { op: 'layout', layout: 'cycle' });
    expect(getShapeSmartArt(frame)!.nodes.map(n => n.id)).toEqual(ids);
    expect(renderSlideToSvg(reopened, slide)).toContain('data-pptx-smartart="cycle"');
    editSmartArt(frame, { op: 'add', parent: null, text: 'Support' });
    expect(getShapeSmartArt(frame)!.nodes).toHaveLength(5);
  });
});

it('rejects invalid trees before writing parts and never flattens a child on relayout', async () => {
  const deck = createPresentation();
  const slide = addBlankSlide(deck);
  const initial = getSlideXmlString(slide);
  const child = { text: 'Child', level: 2 };
  for (const invalid of [[], [child], [{ text: '  ' }], [{ text: 'A' }, { text: 'B', level: 3 }]]) {
    expect(() => addSlideSmartArt(slide, { ...rect, layout: 'hierarchy', nodes: invalid })).toThrow();
  }
  expect(getSlideXmlString(slide)).toBe(initial);
  expect(Object.keys(unzipSync(await savePresentation(deck))).some(n => n.startsWith('ppt/diagrams/'))).toBe(false);
  const frame = addSlideSmartArt(slide, { ...rect, layout: 'hierarchy', nodes: [{ text: 'Root' }, child, child] });
  const info = getShapeSmartArt(frame)!;
  expect(info.nodes[1]!.parent).toBe(info.nodes[0]!.id);
  expect(() => editSmartArt(frame, { op: 'layout', layout: 'list' })).toThrow();
  expect(getShapeSmartArt(frame)).toEqual(info);
});

it('binds each process and cycle connector to a sibling transition with explicit endpoints', async () => {
  const deck = createPresentation();
  for (const layout of ['process', 'cycle'] as const) addSlideSmartArt(addBlankSlide(deck), { ...rect, layout, nodes });
  const files = unzipSync(await savePresentation(deck));
  for (const i of [1, 2]) {
    const definition = strFromU8(files['ppt/diagrams/layout' + i + '.xml']!);
    expect(definition).toContain('axis="followSib"');
    expect(definition).toContain('hideLastTrans="' + (i === 1 ? 1 : 0) + '"');
    expect(definition).toContain('<dgm:shape type="conn"');
    for (const type of ['begPts', 'endPts']) expect(definition).toContain('type="' + type + '"');
    const model = strFromU8(files['ppt/diagrams/data' + i + '.xml']!);
    const transitions = [...model.matchAll(/sibTransId="([^"]+)"/gu)].map(m => m[1]!);
    const links = [...model.matchAll(/presAssocID="([^"]+)" presName="conn"/gu)].map(m => m[1]!);
    expect(links).toEqual(i === 1 ? transitions.slice(0, -1) : transitions);
    for (const id of links) expect(model).toContain('type="presOf" srcId="' + id + '"');
    expect(strFromU8(files['ppt/diagrams/drawing' + i + '.xml']!)).toContain('prst="line"');
  }
});

it('keeps each parent above its descendants when a desktop client regenerates the hierarchy', async () => {
  const deck = createPresentation();
  addSlideSmartArt(addBlankSlide(deck), { ...rect, layout: 'hierarchy',
    nodes: [{ text: 'Region' }, { text: 'East', level: 2 }, { text: 'West', level: 2 }] });
  const definition = strFromU8(unzipSync(await savePresentation(deck))['ppt/diagrams/layout1.xml']!);
  const names = [...definition.matchAll(/<dgm:layoutNode name="([^"]+)"/gu)].map(m => m[1]);
  expect(new Set(names).size).toBe(names.length);
  expect(definition).toMatch(/type="hierChild".*type="hierRoot".*type="tx".*type="hierChild"/su);
  expect(definition).toContain('ptType="parTrans"');
  expect(definition).toContain('type="sibSp"');
  for (const type of ['begPad', 'endPad']) expect(definition).toContain('type="' + type + '" val="0"');
  expect(definition).toContain('type="sp"');
  const loop = definition.match(/<dgm:forEach ref="([^"]+)"/u)?.[1];
  expect(definition).toContain('<dgm:forEach name="' + loop + '"');
});
