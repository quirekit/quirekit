import { expect, it } from 'vitest';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import {
  addTitleSlide, createPresentation, getSlideAnimations, getSlideShapes, getSlides, loadPresentation, savePresentation, setShapeAnimation,
} from '@quirekit/office-kit-pptx';

/** @param xml - A producer's drawing selector. @returns The target after two file round trips. */
async function read(xml: string) {
  const seed = createPresentation();
  const slide = addTitleSlide(seed, 'Graphic');
  setShapeAnimation(getSlideShapes(slide)[0]!, { effect: 'fadeIn' });
  const files = unzipSync(await savePresentation(seed));
  const key = 'ppt/slides/slide1.xml';
  files[key] = strToU8(strFromU8(files[key]!).replace(/<p:spTgt spid="(\d+)"\s*\/>/gu,
    '<p:spTgt spid="$1"><p:graphicEl>' + xml + '</p:graphicEl></p:spTgt>'));
  const loaded = await loadPresentation(zipSync(files));
  const copy = await loadPresentation(await savePresentation(loaded));
  return getSlideAnimations(getSlides(copy)[0]!)[0]!.target;
}

it('keeps chart points, categories and diagram targets distinct inside a single frame', async () => {
  expect(await read('<a:chart bldStep="ptInCategory" seriesIdx="1" categoryIdx="0"/>'))
    .toMatchObject({ kind: 'chart', build: 'ptInCategory', series: 1, category: 0 });
  expect(await read('<a:chart bldStep="category" seriesIdx="-4" categoryIdx="2"/>'))
    .toMatchObject({ kind: 'chart', build: 'category', series: null, category: 2 });
  expect(await read('<a:dgm id="{12345678-1234-1234-1234-1234567890AB}"/>'))
    .toMatchObject({ kind: 'diagram', modelId: '{12345678-1234-1234-1234-1234567890AB}' });
  for (const xml of ['<a:dgm id="{12345678-1234-1234-1234-1234567890AB"/>', '<a:dgm id="9999999999"/>',
    '<a:dgm/>', '<a:chart bldStep="ptInSeries" categoryIdx="1"/>', '<a:dgm id="3"/><a:dgm id="5"/>'])
    expect((await read(xml)).kind).toBe('unsupported');
});
