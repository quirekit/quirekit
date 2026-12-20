import { expect, it } from 'vitest';
import { unzipSync, zipSync, strFromU8, strToU8 } from 'fflate';
import { renderSlideToSvg } from '../../preview/src/index.ts';
import {
  createPresentation, addBlankSlide, addSlideSmartArt, editSmartArt, getShapeSmartArt, getSlideShapes,
  getSlides, getSlideXmlString, savePresentation, loadPresentation, emu, setShapeBounds, setShapeRotation,
  copyShape, removeShape, getShapeId, getShapeKind, getSmartArtDrawing,
} from '@quirekit/office-kit-pptx';

const rect = { x: emu(100000), y: emu(200000), w: emu(7500000), h: emu(4200000) };

/** @returns A native diagram with two identically labelled points. */
function setup() {
  const deck = createPresentation();
  const slide = addBlankSlide(deck);
  const frame = addSlideSmartArt(slide, { ...rect, layout: 'process', nodes: [{ text: 'Build' }, { text: 'Build' }] });
  return { deck, slide, frame };
}

/** @param xml - Serialized slide. @returns Only the content seen by a fallback reader. */
function legacy(xml: string) {
  return xml.replace(/<mc:AlternateContent\b[^>]*>[\s\S]*?<mc:Fallback>([\s\S]*?)<\/mc:Fallback>\s*<\/mc:AlternateContent>/gu, '$1');
}

it('renders one native shape and keeps its portable group in sync across resize, rename and reflow', async () => {
  const { deck, slide, frame } = setup();
  expect(getSlideShapes(slide)).toHaveLength(1);
  expect(getSlideXmlString(slide)).toContain('<mc:Choice Requires="dgm">');
  const id = getShapeSmartArt(frame)!.nodes[1]!.id;
  setShapeBounds(frame, { ...rect, x: emu(123456), w: emu(6500000) });
  setShapeRotation(frame, 30);
  editSmartArt(frame, { op: 'text', id, text: 'Test & check' });
  const first = legacy(getSlideXmlString(slide));
  expect(first).not.toContain('graphicFrame');
  expect(first).toContain('<a:off x="123456"');
  expect(first).toContain('<a:ext cx="6500000"');
  expect(first).toContain('rot="1800000"');
  expect(first).toContain('<a:chExt cx="7500000"');
  expect(first.match(/<a:t>Build<\/a:t>/gu)).toHaveLength(1);
  expect(first).toContain('Test &amp; check');
  expect(renderSlideToSvg(deck, slide).match(/Test &amp; check/gu)).toHaveLength(1);

  const reopened = await loadPresentation(await savePresentation(deck));
  const page = getSlides(reopened)[0]!;
  const shape = getSlideShapes(page)[0]!;
  editSmartArt(shape, { op: 'layout', layout: 'grid' });
  const added = editSmartArt(shape, { op: 'add', text: 'Ship', parent: null });
  const fresh = legacy(getSlideXmlString(page));
  expect(fresh).toContain('<a:chExt cx="6500000"');
  expect(fresh).toContain('<a:t>Ship</a:t>');
  expect(getShapeSmartArt(shape)!.nodes.map(p => p.id)).toContain(added);
  const copy = copyShape(page, shape);
  expect(getShapeId(copy)).not.toBe(getShapeId(shape));
  const expanded = legacy(getSlideXmlString(page));
  const ids = Array.from(expanded.matchAll(/<p:cNvPr\b[^>]*\bid="(\d+)"/gu), m => m[1]);
  expect(new Set(ids).size).toBe(ids.length);
  removeShape(copy);
  expect(getSlideXmlString(page).match(/<mc:AlternateContent/g)).toHaveLength(1);

  const files = unzipSync(await savePresentation(reopened));
  const key = 'ppt/slides/slide1.xml';
  files[key] = strToU8(legacy(strFromU8(files[key]!)));
  const portable = await loadPresentation(zipSync(files));
  const fallback = getSlides(portable)[0]!;
  expect(getShapeKind(getSlideShapes(fallback)[0]!)).toBe('group');
  expect(renderSlideToSvg(portable, fallback)).toContain('Ship');
});

it('upgrades an older unwrapped QuireKit diagram on edit, leaving the initial import untouched', async () => {
  const files = unzipSync(await savePresentation(setup().deck));
  const key = 'ppt/slides/slide1.xml';
  const bare = strFromU8(files[key]!).replace(/<mc:AlternateContent\b[^>]*>\s*<mc:Choice[^>]*>([\s\S]*?)<\/mc:Choice>[\s\S]*?<\/mc:AlternateContent>/u, '$1');
  files[key] = strToU8(bare);
  const deck = await loadPresentation(zipSync(files));
  const slide = getSlides(deck)[0]!;
  const frame = getSlideShapes(slide)[0]!;
  expect(getSlideXmlString(slide)).not.toContain('mc:Fallback');
  editSmartArt(frame, { op: 'add', parent: null, text: 'Deploy' });
  expect(legacy(getSlideXmlString(slide))).toContain('<a:t>Deploy</a:t>');
  expect(getSlideShapes(slide)).toEqual([frame]);
});

it('isolates the model, layout and drawing on same-page, cross-slide and cross-deck copies', async () => {
  const { deck, slide, frame } = setup();
  const target = setup();
  const second = addBlankSlide(deck);
  const a = copyShape(slide, frame);
  const b = copyShape(second, frame);
  const c = copyShape(target.slide, frame);
  for (const [shape, label] of [[a, 'First'], [b, 'Second'], [c, 'Third']] as const) {
    const id = getShapeSmartArt(shape)!.nodes[0]!.id;
    editSmartArt(shape, { op: 'text', id, text: label });
    editSmartArt(shape, { op: 'layout', layout: 'list' });
    expect(getShapeSmartArt(shape)!.nodes[0]!.text).toBe(label);
    expect(getShapeSmartArt(frame)!.family).toBe('process');
  }
  editSmartArt(frame, { op: 'add', parent: null, text: 'Original' });
  for (const [doc, expected] of [[deck, ['Build', 'First', 'Second']], [target.deck, ['Build', 'Third']]] as const) {
    const roundTrip = await loadPresentation(await savePresentation(doc));
    const frames = getSlides(roundTrip).flatMap(s => getSlideShapes(s));
    expect(frames.map(s => getShapeSmartArt(s)!.nodes[0]!.text)).toEqual(expected);
    frames.forEach((s, i) => expect(getSmartArtDrawing(s)).toContain(expected[i]));
  }
  expect(getShapeSmartArt(c)!.nodes).toHaveLength(2);
  expect(getShapeSmartArt(target.frame)!.nodes).toHaveLength(2);
});

it('does not publish an incomplete diagram when its slide cache is missing', async () => {
  const files = unzipSync(await savePresentation(setup().deck));
  delete files['ppt/diagrams/drawing1.xml'];
  const damaged = await loadPresentation(zipSync(files));
  const dest = setup();
  const before = unzipSync(await savePresentation(dest.deck));
  expect(() => copyShape(dest.slide, getSlideShapes(getSlides(damaged)[0]!)[0]!)).toThrow(/missing/iu);
  expect(unzipSync(await savePresentation(dest.deck))).toEqual(before);
});

it('preserves model-owned drawing relationships without rebinding them against unrelated slide ids', async () => {
  const files = unzipSync(await savePresentation(setup().deck));
  const key = 'ppt/slides/_rels/slide1.xml.rels';
  const rels = strFromU8(files[key]!);
  const rel = rels.match(/<Relationship\s[^>]*diagramDrawing[^>]*\/>/u)![0];
  files[key] = strToU8(rels.replace(rel, ''));
  files['ppt/diagrams/_rels/data1.xml.rels'] = strToU8(
    rels.replace(/<Relationship\s[^>]*\/>/gu, link => link === rel ? link.replace('../diagrams/', '') : ''),
  );
  const source = await loadPresentation(zipSync(files));
  const target = setup();
  const shape = copyShape(target.slide, getSlideShapes(getSlides(source)[0]!)[0]!);
  editSmartArt(shape, { op: 'add', parent: null, text: 'Local' });
  const output = await loadPresentation(await savePresentation(target.deck));
  const [original, copy] = getSlideShapes(getSlides(output)[0]!);
  expect(getSmartArtDrawing(original!)).not.toContain('Local');
  expect(getSmartArtDrawing(copy!)).toContain('Local');
});
