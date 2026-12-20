import { expect, it } from 'vitest';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import {
  addBlankSlide, addSlideComment, clearSlideComments, createPresentation, duplicateSlide, getSlideComments,
  getSlides, loadPresentation, removeSlideComment, savePresentation,
} from '@quirekit/office-kit-pptx';

const author = { name: 'Editor' };
const slideName = 'ppt/slides/slide1.xml';
const rel = 'ppt/slides/_rels/slide1.xml.rels';
const extension = '{6950BFC3-D8DA-4A85-94F7-54DA5524770B}';

/** @returns A producer-style common slide identity and a sibling extension. */
async function draft() {
  const pres = createPresentation();
  addBlankSlide(pres);
  const files = unzipSync(await savePresentation(pres));
  const xml = strFromU8(files[slideName]!)
    .replace('</p:cSld>', '<p:extLst><p:ext uri="{BB962C8B-B14F-4D97-AF65-F5344CB8AC3E}"><p14:creationId xmlns:p14="http://schemas.microsoft.com/office/powerpoint/2010/main" val="109857222"/></p:ext></p:extLst></p:cSld>')
    .replace('</p:sld>', '<p:extLst><p:ext uri="untouched"><v:payload xmlns:v="urn:custom"/></p:ext></p:extLst></p:sld>');
  files[slideName] = strToU8(xml);
  return loadPresentation(zipSync(files));
}

it('links the modern part through the slide extension, anchors to cSld and cleans up only its own reference', async () => {
  const deck = await draft();
  const slide = getSlides(deck)[0]!;
  const root = addSlideComment(slide, { author, modern: true, text: 'One' });
  addSlideComment(slide, { author, text: 'Reply', replyTo: root });
  const second = addSlideComment(slide, { author, text: 'Two' });
  removeSlideComment(second);
  const files = unzipSync(await savePresentation(deck));
  const xml = strFromU8(files[slideName]!);
  const id = /<p188:commentRel\b[^>]* r:id="([^"]+)"/u.exec(xml)?.[1];
  expect(id).toBeTruthy();
  expect(xml.split(extension)).toHaveLength(2);
  expect(strFromU8(files[rel]!)).toContain('Id="' + id + '" Type="http://schemas.microsoft.com/office/2018/10/relationships/comments"');
  const part = Object.keys(files).find(key => key.startsWith('ppt/comments/'))!;
  expect(strFromU8(files[part]!)).toContain('<pc:sldMk cId="109857222" sldId="256"/>');
  const reloaded = await loadPresentation(zipSync(files));
  expect(clearSlideComments(getSlides(reloaded)[0]!)).toBe(2);
  const cleared = unzipSync(await savePresentation(reloaded));
  const body = strFromU8(cleared[slideName]!);
  expect(body).not.toContain(extension);
  expect(body).toContain('uri="untouched"');
  expect(body).toContain('val="109857222"');
  expect(strFromU8(cleared[rel]!)).not.toContain('/relationships/comments');
  expect(cleared[part]).toBeUndefined();
});

it('gives copied slides independent comment parts and slide identities without changing the source', async () => {
  const deck = createPresentation();
  const slide = addBlankSlide(deck);
  addSlideComment(slide, { author, modern: true, text: 'Hello' });
  const copy = duplicateSlide(deck, slide);
  const files = unzipSync(await savePresentation(deck));
  const anchors = Object.keys(files).filter(key => key.startsWith('ppt/comments/')).map(key => strFromU8(files[key]!));
  expect(anchors).toHaveLength(2);
  const ids = [1, 2].map(n => /<p14:creationId\b[^>]* val="(\d+)"/u.exec(strFromU8(files['ppt/slides/slide' + n + '.xml']!))?.[1]);
  expect(ids[0]).toBeTruthy();
  expect(ids[1]).toBeTruthy();
  expect(ids[0]).not.toBe(ids[1]);
  for (const [index, id] of ids.entries()) expect(anchors.join('')).toContain('<pc:sldMk cId="' + id + '" sldId="' + (256 + index) + '"/>');
  clearSlideComments(copy);
  expect(getSlideComments(slide)).toHaveLength(1);
  expect(getSlideComments(copy)).toHaveLength(0);
});
