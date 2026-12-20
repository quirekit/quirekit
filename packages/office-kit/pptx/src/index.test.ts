import { describe, expect, it } from 'vitest';
import manifest from '../package.json' with { type: 'json' };
import {
  createPresentation,
  getCoreProperties,
  getExtendedProperties,
  loadPresentation,
  savePresentation,
  setCoreProperties,
  setExtendedProperties,
  VERSION,
} from './index.ts';

describe(manifest.name, () => {
  it('exports a VERSION string', () => {
    expect(typeof VERSION).toBe('string');
  });

  it('uses the package name for the author, last editor and application of a new deck', async () => {
    const deck = createPresentation();
    for (const pres of [deck, await loadPresentation(await savePresentation(deck))]) {
      expect(getCoreProperties(pres)).toMatchObject({
        creator: manifest.name,
        lastModifiedBy: manifest.name,
      });
      expect(getExtendedProperties(pres)?.application).toBe(manifest.name);
    }
  });

  it('preserves existing document properties on save', async () => {
    const deck = createPresentation();
    const authors = { creator: 'Alice', lastModifiedBy: 'Bob' };
    setCoreProperties(deck, authors);
    setExtendedProperties(deck, { application: 'Slide Studio' });
    const reopened = await loadPresentation(await savePresentation(deck));
    expect(getCoreProperties(reopened)).toMatchObject(authors);
    expect(getExtendedProperties(reopened)?.application).toBe('Slide Studio');
  });
});
