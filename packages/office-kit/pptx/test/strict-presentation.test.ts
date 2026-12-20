import { expect, it } from 'vitest';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import {
  addContentSlide, createPresentation, getPresentationTheme, getShapeText, getSlideShapes, getSlides,
  loadPresentation, savePresentation, setShapeText, setPresentationTheme,
} from '@quirekit/office-kit-pptx';

const strict = 'http://purl.oclc.org/ooxml/';
const normal = 'http://schemas.openxmlformats.org/';

/** @returns A strict deck without the optional conformance marker and with opaque XML. */
async function sample() {
  const deck = createPresentation();
  addContentSlide(deck, { title: 'Change', body: 'Body' });
  const parts = unzipSync(await savePresentation(deck));
  for (const [key, bytes] of Object.entries(parts)) {
    if (!/\.(xml|rels)$/u.test(key)) continue;
    const xml = strFromU8(bytes).replace(/http:\/\/schemas.openxmlformats.org\/(presentationml|officeDocument|drawingml)\/2006\//gu, strict + '$1/');
    parts[key] = strToU8(xml);
  }
  parts['ppt/slides/slide1.xml'] = strToU8(strFromU8(parts['ppt/slides/slide1.xml']!).replace('>Body<', '>' + strict + 'drawingml/main<'));
  parts['customXml/item1.xml'] = strToU8('<doc xmlns="' + strict + 'drawingml/main">custom data</doc>');
  return parts;
}

it('edits Strict XML without rewriting user text, untouched resources or newly created relationships to the wrong dialect', async () => {
  const parts = await sample();
  const deck = await loadPresentation(zipSync(parts));
  const slide = getSlides(deck)[0]!;
  expect(getShapeText(getSlideShapes(slide)[1]!)).toBe(strict + 'drawingml/main');
  setShapeText(getSlideShapes(slide)[0]!, normal + 'drawingml/2006/main');
  setPresentationTheme(deck, { accent1: '#CA1024' });
  addContentSlide(deck, { title: 'New', body: 'New body' });
  const bytes = await savePresentation(deck);
  const saved = unzipSync(bytes);
  for (const key of ['_rels/.rels', 'ppt/slideMasters/slideMaster1.xml', 'customXml/item1.xml']) {
    expect(saved[key]).toEqual(parts[key]);
  }
  expect(strFromU8(saved['ppt/slides/slide2.xml']!)).toContain(strict + 'presentationml/main');
  expect(strFromU8(saved['ppt/slides/_rels/slide2.xml.rels']!)).toContain(strict + 'officeDocument/relationships/slideLayout');
  const copy = await loadPresentation(bytes);
  expect(getSlides(copy)).toHaveLength(2);
  expect(getShapeText(getSlideShapes(getSlides(copy)[0]!)[0]!)).toBe(normal + 'drawingml/2006/main');
  expect(getPresentationTheme(copy)?.accent1).toBe('#CA1024');
});
