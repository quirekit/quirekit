import { expect, it } from 'vitest';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import {
  addBlankSlide, addSlideSmartArt, createPresentation, emu, getShapeImageFillBytes,
  getSlides, getSlideShapes, getSmartArtPrimitives, loadPresentation, savePresentation,
} from '../src/api/index.ts';
import { renderSlideToSvg } from '../../preview/src/index.ts';

const pixel = Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64'));
const office = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

/**
 * Use a relationship id which also occurs on the parent slide.
 * @param mode - Drawing relationship to put in the archive.
 * @returns Reopened presentation and projected child shape.
 */
async function drawing(mode: string) {
  const deck = createPresentation();
  addSlideSmartArt(addBlankSlide(deck), {
    x: emu(0), y: emu(0), w: emu(5000000), h: emu(2500000),
    layout: 'list', nodes: [{ text: 'Sales' }],
  });
  const zip = unzipSync(await savePresentation(deck));
  const key = 'ppt/diagrams/drawing1.xml';
  const blip = '<a:blipFill><a:blip xmlns:r="' + office + '" r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></a:blipFill>';
  zip[key] = strToU8(strFromU8(zip[key]!).replace(/<a:solidFill>.*?<\/a:solidFill>/u, blip));
  zip['ppt/media/icon.png'] = pixel;
  zip['[Content_Types].xml'] = strToU8(strFromU8(zip['[Content_Types].xml']!).replace('</Types>',
    '<Override PartName="/ppt/media/icon.png" ContentType="image/png"/></Types>'));
  const rel = '<Relationship Id="rId1" Type="' + office + '/' + (mode === 'wrong' ? 'slideLayout' : 'image') +
    '" Target="../media/icon.png" TargetMode="' + (mode === 'remote' ? 'External' : 'Internal') + '"/>';
  zip['ppt/diagrams/_rels/drawing1.xml.rels'] = strToU8(
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    (mode === 'absent' ? '' : rel) + '</Relationships>');
  const copy = await loadPresentation(zipSync(zip));
  const slide = getSlides(copy)[0]!;
  const shape = getSmartArtPrimitives(getSlideShapes(slide)[0]!)[0]!.shape;
  return { copy, slide, shape };
}

it('uses the diagram drawing as the image relationship owner on both reads and previews', async () => {
  const { copy, slide, shape } = await drawing('local');
  expect(getShapeImageFillBytes(shape)).toEqual(pixel);
  expect(renderSlideToSvg(copy, slide)).toContain('data:image/png;base64,');
});

it.each(['wrong', 'remote', 'absent'])('does not resolve a %s image against slide resources', async mode => {
  const { shape } = await drawing(mode);
  expect(getShapeImageFillBytes(shape)).toBeNull();
});

it('fits a saved multi-line diagram text frame while leaving its authored runs intact', async () => {
  const doc = createPresentation();
  addSlideSmartArt(addBlankSlide(doc), {
    x: emu(0), y: emu(0), w: emu(5000000), h: emu(2500000),
    layout: 'list', nodes: [{ text: 'First' }],
  });
  const zip = unzipSync(await savePresentation(doc));
  const path = 'ppt/diagrams/drawing1.xml';
  const frame = '<dsp:txXfrm><a:off x="500000" y="964250"/><a:ext cx="4000000" cy="571500"/></dsp:txXfrm>';
  const label = strFromU8(zip[path]!)
    .replace('<a:normAutofit/>', '<a:noAutofit/>')
    .replace('</dsp:sp>', frame + '</dsp:sp>')
    .replace('</dsp:txBody>', '<a:p><a:r><a:rPr sz="1800"/><a:t>Middle</a:t></a:r></a:p>' +
      '<a:p><a:r><a:rPr sz="1800"/><a:t>Last</a:t></a:r></a:p></dsp:txBody>');
  zip[path] = strToU8(label);
  const copy = await loadPresentation(zipSync(zip));
  const slide = getSlides(copy)[0]!;
  const svg = renderSlideToSvg(copy, slide);
  expect(svg).toContain('First');
  expect(svg).toContain('Last');
  const sizes = Array.from(svg.matchAll(/font-size:([\d.]+)px/gu), match => Number(match[1]));
  expect(sizes.length).toBeGreaterThan(0);
  expect(Math.max(...sizes)).toBeLessThan(24);
  expect(strFromU8(unzipSync(await savePresentation(copy))[path]!)).toBe(label);
});
