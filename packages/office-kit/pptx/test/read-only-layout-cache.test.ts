// QuireKit addition: read-only layout trees are shared per part version and
// re-read once the layout part is written.

import { readFile } from 'node:fs/promises';
import { expect, it } from 'vitest';
import {
  getSlideLayout,
  getSlideLayoutName,
  getSlides,
  loadPresentation,
  setSlideLayoutName,
} from '../src/api/index.ts';
import { getSlideLayoutReadOnly } from '../src/api/fn/shape-slide-read.ts';

const fixture = () =>
  readFile(new URL('./fixtures/minimal/layout-decoration.pptx', import.meta.url));

it('shares one parsed layout until the layout part is written', async () => {
  const pres = await loadPresentation(await fixture());
  const slide = getSlides(pres)[0]!;
  const first = getSlideLayoutReadOnly(slide)!;
  expect(getSlideLayoutReadOnly(slide)).toBe(first);
  expect(getSlideLayoutName(first)).toBe(getSlideLayoutName(getSlideLayout(slide)!));

  setSlideLayoutName(getSlideLayout(slide)!, 'Renamed layout');

  const next = getSlideLayoutReadOnly(slide)!;
  expect(next).not.toBe(first);
  expect(getSlideLayoutName(next)).toBe('Renamed layout');
});

it('keeps read-only layouts of separately loaded decks apart', async () => {
  const bytes = await fixture();
  const a = await loadPresentation(bytes);
  const b = await loadPresentation(bytes);
  setSlideLayoutName(getSlideLayout(getSlides(a)[0]!)!, 'Only in A');

  expect(getSlideLayoutName(getSlideLayoutReadOnly(getSlides(a)[0]!)!)).toBe('Only in A');
  expect(getSlideLayoutName(getSlideLayoutReadOnly(getSlides(b)[0]!)!)).not.toBe('Only in A');
});
