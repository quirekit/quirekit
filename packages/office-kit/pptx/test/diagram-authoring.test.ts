import { renderSlideToSvg } from '../../preview/src/index.ts';
import { expect, it } from 'vitest';
import { zipSync, unzipSync, strToU8, strFromU8 } from 'fflate';
import { addBlankSlide, createPresentation, editSmartArt, getShapeSmartArt, getSlideShapes, getSlides, loadPresentation, savePresentation } from '@quirekit/office-kit-pptx';

const diagram = 'http://schemas.openxmlformats.org/drawingml/2006/diagram';
const drawing = 'http://schemas.openxmlformats.org/drawingml/2006/main';
const cache = 'http://schemas.microsoft.com/office/drawing/2008/diagram';
const rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

/** @returns A small native tree. Both children have the same label in a different order in the drawing. */
async function sample() {
  const seed = createPresentation();
  addBlankSlide(seed);
  const parts = unzipSync(await savePresentation(seed));
  /** @param name - Part. @param close - Closing tag. @param xml - Markup to insert. */
  const append = (name: string, close: string, xml: string) => {
    parts[name] = strToU8(strFromU8(parts[name]!).replace(close, xml + close));
  };
  append('ppt/slides/slide1.xml', '</p:spTree>', `<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="7" name="Teams"/><p:cNvGraphicFramePr/><p:nvPr/></p:nvGraphicFramePr>
    <p:xfrm><a:off x="80000" y="70000"/><a:ext cx="8200000" cy="4200000"/></p:xfrm><a:graphic><a:graphicData uri="${diagram}">
    <dgm:relIds xmlns:dgm="${diagram}" xmlns:r="${rel}" r:dm="dm"/></a:graphicData></a:graphic></p:graphicFrame>`);
  append('ppt/slides/_rels/slide1.xml.rels', '</Relationships>', `<Relationship Id="dm" Type="${rel}/diagramData" Target="../diagrams/data1.xml"/>
    <Relationship Id="drawing" Type="http://schemas.microsoft.com/office/2007/relationships/diagramDrawing" Target="../diagrams/drawing1.xml"/>`);
  append('[Content_Types].xml', '</Types>', '<Override PartName="/ppt/diagrams/data1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.diagramData+xml"/><Override PartName="/ppt/diagrams/drawing1.xml" ContentType="application/vnd.ms-office.drawingml.diagramDrawing+xml"/>');
  const points = ['HQ', 'Office', 'Office'];
  parts['ppt/diagrams/data1.xml'] = strToU8(`<dgm:dataModel xmlns:dgm="${diagram}" xmlns:a="${drawing}" xmlns:dsp="${cache}">
    <dgm:ptLst><dgm:pt type="doc" modelId="0"><dgm:prSet loTypeId="urn:microsoft.com/office/officeart/2005/8/layout/orgChart1"/></dgm:pt>
    ${points.map((value, i) => `<dgm:pt modelId="${i+1}"><dgm:t><a:p><a:r><a:rPr b="1"/><a:t>${value}</a:t></a:r></a:p></dgm:t></dgm:pt>
      <dgm:pt type="pres" modelId="${i+11}"><dgm:prSet presAssocID="${i+1}"/></dgm:pt>`).join('')}</dgm:ptLst>
    <dgm:cxnLst>${points.map((_, i) => `<dgm:cxn modelId="${i+21}" srcId="${i ? 1 : 0}" destId="${i+1}" srcOrd="${i === 2 ? 1 : 0}" destOrd="0"/>`).join('')}</dgm:cxnLst>
    <dgm:extLst><a:ext uri="${cache}"><dsp:dataModelExt relId="drawing"/></a:ext></dgm:extLst></dgm:dataModel>`);
  parts['ppt/diagrams/drawing1.xml'] = strToU8(`<dsp:drawing xmlns:dsp="${cache}" xmlns:a="${drawing}"><dsp:spTree><dsp:nvGrpSpPr/><dsp:grpSpPr/>
    ${[2,1,0].map(i => `<dsp:sp modelId="${i+11}"><dsp:txBody><a:p><a:r><a:t>${points[i]}</a:t></a:r></a:p></dsp:txBody></dsp:sp>`).join('')}</dsp:spTree></dsp:drawing>`);
  return loadPresentation(zipSync(parts));
}

/** @param deck - Fixture. @returns Its single SmartArt frame. */
const frame = (deck: ReturnType<typeof createPresentation>) => getSlideShapes(getSlides(deck)[0]!)[0]!;

it('uses model ids to change one of two identical labels and preserves formatting', async () => {
  const deck = await sample();
  editSmartArt(frame(deck), { op: 'text', id: '2', before: 'Office', text: 'East & West' });
  const bytes = await savePresentation(deck), parts = unzipSync(bytes);
  expect(strFromU8(parts['ppt/diagrams/drawing1.xml']!)).toMatch(/modelId="12"[^]*?East &amp; West/u);
  expect(strFromU8(parts['ppt/diagrams/data1.xml']!)).toContain('b="1"');
  const copy = await loadPresentation(bytes);
  expect(getShapeSmartArt(frame(copy))?.nodes.map(item => item.text)).toEqual(['HQ', 'East & West', 'Office']);
  expect(() => editSmartArt(frame(copy), { op: 'text', id: '2', before: 'Office', text: 'Wrong' })).toThrow();
});

it('reflows a hierarchy after inserting and moving children and refuses cycles and implicit subtree deletion', async () => {
  const deck = await sample(), shape = frame(deck);
  const id = editSmartArt(shape, { op: 'add', parent: '2', text: 'New' });
  editSmartArt(shape, { op: 'move', id: '3', parent: '2', position: 1 });
  const bytes = await savePresentation(deck);
  expect(() => editSmartArt(shape, { op: 'move', id: '2', parent: id })).toThrow();
  expect(() => editSmartArt(shape, { op: 'remove', id: '2' })).toThrow();
  expect(await savePresentation(deck)).toEqual(bytes);
  const saved = frame(await loadPresentation(bytes));
  expect(getShapeSmartArt(saved)?.nodes.map(item => [item.id, item.level])).toEqual([['1', 1], ['2', 2], ['3', 3], [id, 3]]);
  expect(strFromU8(unzipSync(bytes)['ppt/diagrams/drawing1.xml']!)).toContain('New');
  editSmartArt(saved, { op: 'remove', id });
  expect(getShapeSmartArt(saved)?.nodes).toHaveLength(3);
});

it('previews the hierarchy without a saved drawing and escapes labels as text', async () => {
  const parts = unzipSync(await savePresentation(await sample()));
  const name = 'ppt/diagrams/data1.xml';
  parts[name] = strToU8(strFromU8(parts[name]!).replace('<dsp:dataModelExt relId="drawing"/>', ''));
  const deck = await loadPresentation(zipSync(parts));
  const shape = frame(deck);
  expect(getShapeSmartArt(shape)?.hasDrawing).toBe(false);
  expect(renderSlideToSvg(deck, getSlides(deck)[0]!)).toContain('Office');
  editSmartArt(shape, { op: 'add', parent: '1', text: 'North & <South>' });
  const bytes = await savePresentation(deck);
  const saved = frame(await loadPresentation(bytes));
  expect(getShapeSmartArt(saved)?.hasDrawing).toBe(true);
  const output = unzipSync(bytes);
  expect(output['ppt/diagrams/drawing1.xml']).toEqual(parts['ppt/diagrams/drawing1.xml']);
  expect(strFromU8(output['ppt/diagrams/drawing2.xml']!)).toContain('North &amp; &lt;South&gt;');
  const svg = renderSlideToSvg(deck, getSlides(deck)[0]!);
  expect(svg).toContain('North &amp; &lt;South&gt;');
  expect(svg).toContain('data-pptx-smartart="hierarchy"');
  expect(svg).not.toContain('<South>');
});

it('keeps shared models readable and refuses a write through either alias', async () => {
  const parts = unzipSync(await savePresentation(await sample()));
  const name = 'ppt/slides/_rels/slide1.xml.rels';
  parts[name] = strToU8(strFromU8(parts[name]!).replace('</Relationships>',
    `<Relationship Id="another" Type="${rel}/diagramData" Target="../diagrams/data1.xml"/></Relationships>`));
  const deck = await loadPresentation(zipSync(parts));
  const before = await savePresentation(deck);
  expect(getShapeSmartArt(frame(deck))?.nodes).toHaveLength(3);
  expect(() => editSmartArt(frame(deck), { op: 'text', id: '2', text: 'East' })).toThrow(/shared/u);
  expect(await savePresentation(deck)).toEqual(before);
});
