import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { expect, it } from 'vitest';
import { addBlankSlide, createPresentation, getSlideMasterPartNames, getSlides, importSlideMaster, loadPresentation, savePresentation } from '@quirekit/office-kit-pptx';

const manifest = '[Content_Types].xml';
const presentation = 'ppt/presentation.xml';

/**
 * @returns A minimal package that can be changed like a third-party producer's ZIP.
 */
async function parts() {
  const deck = createPresentation();
  addBlankSlide(deck);
  return unzipSync(await savePresentation(deck));
}

it('accepts omitted master ids without synthesizing XML or making r:id optional', async () => {
  const files = await parts();
  const xml = strFromU8(files[presentation]!).replace(/(<p:sldMasterId\b[^>]*?) id="\d+"/, '$1');
  expect(xml).not.toMatch(/<p:sldMasterId\b[^>]* id=/);
  files[presentation] = strToU8(xml);
  const deck = await loadPresentation(zipSync(files));
  expect(getSlideMasterPartNames(deck)).toHaveLength(1);
  expect(getSlides(deck)).toHaveLength(1);
  expect(strFromU8(unzipSync(await savePresentation(deck))[presentation]!)).toBe(xml);
  files[presentation] = strToU8(xml.replace(/(<p:sldMasterId\b[^>]*?) r:id="[^"]+"/, '$1'));
  const broken = await loadPresentation(zipSync(files));
  expect(() => getSlideMasterPartNames(broken)).toThrow(/missing r:id/);
});

it('maps only unambiguous URL-encoded media overrides and leaves media bytes alone', async () => {
  const files = await parts();
  const name = 'ppt/media/Cortázar 1.wav';
  const encoded = 'ppt/media/Cort%C3%A1zar%201.wav';
  files[name] = strToU8('RIFF');
  files[manifest] = strToU8(strFromU8(files[manifest]!).replace('</Types>',
    '<Override PartName="/' + encoded + '" ContentType="audio/x-wav"/></Types>'));
  const saved = await savePresentation(await loadPresentation(zipSync(files)));
  expect(unzipSync(saved)[name]).toEqual(files[name]);
  expect(strFromU8(unzipSync(saved)[manifest]!)).toContain('PartName="/' + name + '" ContentType="audio/x-wav"');
  await loadPresentation(saved);
  files[encoded] = strToU8('other');
  await expect(loadPresentation(zipSync(files))).rejects.toThrow(/no content type/);
});

it('round-trips unregistered media and producer debris as opaque bytes only', async () => {
  const files = await parts();
  const names = ['[trash]/0000.dat', 'ppt/slides/.slide1.xml.swp', 'ppt/media/video.avi', 'ppt/media/audio.mp3'];
  for (const name of names) files[name] = strToU8('b0VIM 8.0');
  const saved = await savePresentation(await loadPresentation(zipSync(files)));
  const copy = unzipSync(saved);
  for (const name of names) {
    expect(copy[name]).toEqual(files[name]);
    expect(strFromU8(copy[manifest]!)).toContain('PartName="/' + name + '" ContentType="application/octet-stream"');
  }
  await loadPresentation(saved);
  for (const name of ['ppt/media/payload.bin', 'ppt/slides/.slide1.xml.swp', 'ppt/missing.dat']) {
    await expect(loadPresentation(zipSync({ ...files, [name]: strToU8('unknown') }))).rejects.toThrow(/no content type/);
  }
});

it('copies design tags independently but rejects non-tag data in the same folder atomically', async () => {
  const files = await parts();
  const rels = 'ppt/slideMasters/_rels/slideMaster1.xml.rels';
  const tag = 'ppt/tags/tag1.xml';
  files[rels] = strToU8(strFromU8(files[rels]!).replace('</Relationships>',
    '<Relationship Id="rId99" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/tags" Target="../tags/tag1.xml"/></Relationships>'));
  files[manifest] = strToU8(strFromU8(files[manifest]!).replace('</Types>',
    '<Override PartName="/ppt/tags/tag1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.tags+xml"/></Types>'));
  files[tag] = strToU8('<p:tagLst xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:tag name="Region" val="EMEA"/></p:tagLst>');
  const target = createPresentation();
  const source = await loadPresentation(zipSync(files));
  const master = getSlideMasterPartNames(source)[0]!;
  const added = importSlideMaster(target, source, master);
  const saved = unzipSync(await savePresentation(target));
  expect(saved['ppt/tags/tag1-copy1.xml']).toEqual(files[tag]);
  expect(strFromU8(saved['ppt/slideMasters/_rels/' + added.split('/').pop() + '.rels']!)).toContain('/ppt/tags/tag1-copy1.xml');
  files[tag] = strToU8('<other/>');
  const invalid = await loadPresentation(zipSync(files));
  expect(() => importSlideMaster(target, invalid, master)).toThrow(/outside its design/);
  expect(getSlideMasterPartNames(target)).toHaveLength(2);
});
