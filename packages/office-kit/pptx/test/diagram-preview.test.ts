import { expect, it } from 'vitest';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { addBlankSlide, addSlideSmartArt, createPresentation, editSmartArt, emu, getShapeSmartArt, getSlides, getSlideShapes, getSlideXmlString, loadPresentation, savePresentation } from '@quirekit/office-kit-pptx';
import { fitLabel } from '../../preview/src/diagram-label.ts';
import { defaultMeasurer, renderSlideToSvg } from '../../preview/src/index.ts';

it('renders saved drawings for unknown layouts in both text modes without adding slide targets', async () => {
  const deck = createPresentation();
  addSlideSmartArt(addBlankSlide(deck), { x: emu(95250), y: emu(190500), w: emu(5000000), h: emu(2400000),
    layout: 'list', nodes: [{ text: 'Alpha' }, { text: 'Beta' }] });
  const zip = unzipSync(await savePresentation(deck));
  const key = 'ppt/diagrams/data1.xml';
  zip[key] = strToU8(strFromU8(zip[key]!).replaceAll('quire-list', 'otherLayout'));
  const copy = await loadPresentation(zipSync(zip));
  const slide = getSlides(copy)[0]!;
  const shape = getSlideShapes(slide)[0]!;
  expect(getShapeSmartArt(shape)?.canReflow).toBe(false);
  const xml = getSlideXmlString(slide);
  for (const mode of ['foreignObject', 'svg'] as const) {
    const svg = renderSlideToSvg(copy, slide, { textLayout: mode });
    expect(svg).toContain('data-pptx-smartart=');
    expect(svg).toContain('data-pptx-diagram-id=');
    expect(svg.match(/data-pptx-shape-id=/gu)).toHaveLength(1);
    expect(svg).toContain('Alpha');
    expect(svg).toContain('Beta');
    expect(svg).not.toContain('data-pptx-fallback="graphicFrame"');
  }
  expect(getSlideXmlString(slide)).toBe(xml);
});

it('distinguishes a read-only layout approximation from editable geometry and opaque data', async () => {
  const deck = createPresentation();
  addSlideSmartArt(addBlankSlide(deck), { x: emu(0), y: emu(0), w: emu(6000000), h: emu(3000000),
    layout: 'list', nodes: [{ text: 'A & B' }, { text: 'C' }] });
  const zip = unzipSync(await savePresentation(deck));
  const key = 'ppt/diagrams/data1.xml';
  const data = strFromU8(zip[key]!).replace(/<dgm:extLst>.*?<\/dgm:extLst>/su, '');
  for (const layout of ['chevron1', 'cycle8#1', 'pyramid1', 'hList1', 'foreignLayout']) {
    zip[key] = strToU8(data.replaceAll('quire-list', layout));
    const copy = await loadPresentation(zipSync(zip));
    const slide = getSlides(copy)[0]!;
    const frame = getSlideShapes(slide)[0]!;
    const svg = renderSlideToSvg(copy, slide);
    expect(getShapeSmartArt(frame)?.canReflow).toBe(false);
    if (layout === 'foreignLayout') {
      expect(svg).not.toContain('data-pptx-smartart=');
      continue;
    }
    expect(svg).toContain('data-pptx-smartart-approximation="' + layout + '"');
    expect(svg).toContain('A &amp; B');
    if (layout === 'chevron1' || layout === 'pyramid1') expect(svg).toContain('<polygon');
    expect(strFromU8(unzipSync(await savePresentation(copy))[key]!)).toBe(strFromU8(zip[key]!));
  }
});

it('recognizes a desktop revision of an owned layout without granting write access to broken drawings', async () => {
  const deck = createPresentation();
  addSlideSmartArt(addBlankSlide(deck), { x: emu(0), y: emu(0), w: emu(6000000), h: emu(3000000),
    layout: 'list', nodes: [{ text: 'East' }, { text: 'West' }] });
  const zip = unzipSync(await savePresentation(deck));
  const data = 'ppt/diagrams/data1.xml';
  for (const key of [data, 'ppt/diagrams/layout1.xml'])
    zip[key] = strToU8(strFromU8(zip[key]!).replaceAll('quire-list', 'quire-list#13'));
  const copy = await loadPresentation(zipSync(zip));
  const frame = getSlideShapes(getSlides(copy)[0]!)[0]!;
  expect(getShapeSmartArt(frame)?.canReflow).toBe(true);
  editSmartArt(frame, { op: 'layout', layout: 'cycle' });
  expect(getShapeSmartArt(frame)?.family).toBe('cycle');

  delete zip['ppt/diagrams/drawing1.xml'];
  zip[data] = strToU8(strFromU8(zip[data]!).replaceAll('quire-list#13', 'BarList'));
  const broken = await loadPresentation(zipSync(zip));
  const slide = getSlides(broken)[0]!;
  const shape = getSlideShapes(slide)[0]!;
  expect(getShapeSmartArt(shape)).toBeNull();
  expect(renderSlideToSvg(broken, slide)).toContain('data-pptx-smartart-approximation="BarList"');
  expect(() => editSmartArt(shape, { op: 'layout', layout: 'grid' })).toThrow();
});

it('projects the zero-height custom path PowerPoint writes for a horizontal process link', async () => {
  const deck = createPresentation();
  addSlideSmartArt(addBlankSlide(deck), { x: emu(0), y: emu(0), w: emu(6000000), h: emu(3000000),
    layout: 'process', nodes: [{ text: 'Alpha' }, { text: 'Beta' }] });
  const zip = unzipSync(await savePresentation(deck));
  const key = 'ppt/diagrams/drawing1.xml';
  const cache = strFromU8(zip[key]!);
  const width = cache.match(/<a:ext cx="(\d+)" cy="0"/u)![1];
  const path = '<a:custGeom><a:pathLst><a:path><a:moveTo><a:pt x="0" y="0"/></a:moveTo>' +
    '<a:lnTo><a:pt x="' + width + '" y="0"/></a:lnTo></a:path></a:pathLst></a:custGeom>';
  zip[key] = strToU8(cache.replace(/<a:prstGeom prst="line">.*?<\/a:prstGeom>/su, path));
  const copy = await loadPresentation(zipSync(zip));
  const svg = renderSlideToSvg(copy, getSlides(copy)[0]!);
  expect(svg.match(/data-pptx-diagram-id=/gu)).toHaveLength(3);
  expect(svg).toContain('<line ');
  expect(strFromU8(unzipSync(await savePresentation(copy))[key]!)).toBe(strFromU8(zip[key]!));
});

it('wraps long reconstructed labels within each original animation target', async () => {
  const deck = createPresentation();
  const long = '财务与业务分析团队 👩‍💻 Research & development';
  addSlideSmartArt(addBlankSlide(deck), {x:emu(0),y:emu(0),w:emu(4500000),h:emu(2000000),
    layout:'process',nodes:[{text:long},{text:'下一步'}]});
  const zip = unzipSync(await savePresentation(deck));
  const key = 'ppt/diagrams/data1.xml';
  zip[key] = strToU8(strFromU8(zip[key]!).replace(/<dgm:extLst>.*?<\/dgm:extLst>/su,'').replaceAll('quire-process','chevron1'));
  const opened = await loadPresentation(zipSync(zip));
  const svg = renderSlideToSvg(opened,getSlides(opened)[0]!,{textLayout:'svg'});
  expect(svg).toContain('<tspan');
  expect(svg).toContain('👩‍💻');
  expect(svg).toContain('&amp;');
  expect(svg).toContain('下一步');
  expect(svg.match(/data-pptx-diagram-id=/gu)).toHaveLength(2);
  expect(svg).not.toMatch(/NaN|Infinity/u);
});

it('keeps closing punctuation with the preceding word and honors hard breaks', () => {
  const {lines} = fitLabel('Invoke the Set property. Again, we need a null.\n第二段，检查结果。',132,140,defaultMeasurer);
  expect(lines.some(line=>line.startsWith('第二段'))).toBe(true);
  expect(lines.every(line=>!/^[.,，。]/u.test(line))).toBe(true);
  expect(lines.join('').replaceAll(' ','')).toBe('InvoketheSetproperty.Again,weneedanull.第二段，检查结果。');
});
