import { expect, it } from 'vitest';
import {
  addSlideMaster, addSlide, createPresentation, getPresentationFonts, getPresentationTheme, getSlideMasterLayouts,
  getSlideMasterName, getSlideMasterPartNames, getSlides, loadPresentation, savePresentation,
  setPresentationFonts, setPresentationTheme, setSlideMasterName, getSlideMasterPartName,
} from '@quirekit/office-kit-pptx';
import { INTERNAL_PACKAGE } from '../src/api/_internal-symbols.ts';
import { partName } from '../src/internal/opc/index.ts';

it('keeps the first theme and fonts intact while editing an independent second master', async () => {
  const deck = createPresentation();
  const before = getPresentationTheme(deck);
  const fonts = getPresentationFonts(deck);
  const second = addSlideMaster(deck);
  addSlide(deck, { layout: getSlideMasterLayouts(deck, second)[0]! });
  setPresentationTheme(deck, { accent1: '#ABCDEF' }, second);
  setPresentationFonts(deck, { minorLatin: 'Georgia' }, second);
  const copy = await loadPresentation(await savePresentation(deck));
  expect(getPresentationTheme(copy)).toEqual(before);
  expect(getPresentationFonts(copy)).toEqual(fonts);
  const master = getSlideMasterPartName(getSlides(copy)[0]!)!;
  expect(getPresentationTheme(copy, master)?.accent1).toBe('#ABCDEF');
  expect(getPresentationFonts(copy, master)?.minorLatin).toBe('Georgia');
  expect(() => setPresentationTheme(copy, { accent1: '#123456' }, '/ppt/not-a-master.xml')).toThrow();
});

it('splits a shared theme only on write and preserves the other master and its name', async () => {
  const deck = createPresentation();
  const first = getSlideMasterPartNames(deck)[0]!;
  const second = addSlideMaster(deck);
  const pkg = deck[INTERNAL_PACKAGE];
  const rels = pkg.getRels(partName(second))!;
  rels.items = rels.items.map(rel => rel.type.endsWith('/theme') ? { ...rel, target: '../theme/theme1.xml' } : rel);
  pkg.setRels(partName(second), rels);
  const before = getPresentationTheme(deck);
  const name = getSlideMasterName(deck, first);
  setSlideMasterName(deck, second, 'Independent');
  setPresentationTheme(deck, { accent1: '#112233' }, second);
  const copy = await loadPresentation(await savePresentation(deck));
  expect(getPresentationTheme(copy)).toEqual(before);
  expect(getSlideMasterName(copy, first)).toBe(name);
  expect(getSlideMasterName(copy, second)).toBe('Independent');
  expect(getPresentationTheme(copy, second)?.accent1).toBe('#112233');
});
