import { expect, it } from 'vitest';
import { unzipSync, zipSync, strFromU8, strToU8 } from 'fflate';
import {
  addBlankSlide, addSlideMedia, addSlideTextBox, createPresentation, emu, getShapeId,
  getSlideAnimationDetails, getSlideAnimations, getSlideShapes, getSlides, getSlideXmlString, loadPresentation,
  readEffectTiming, removeShape, savePresentation, setShapeAnimation, setShapeMediaPlayback, updateSlideAnimation,
  withTimingLifted, writeEffectTiming,
} from '@quirekit/office-kit-pptx';

/** @returns A short mono PCM fixture with two named positions and an animated caption. */
function sample() {
  const deck = createPresentation();
  const slide = addBlankSlide(deck);
  const rect = { x: emu(1000), y: emu(1000), w: emu(1400000), h: emu(800000) };
  const data = new Uint8Array(16044);
  const view = new DataView(data.buffer);
  for (const [at, label] of [[0, 'RIFF'], [8, 'WAVEfmt '], [36, 'data']] as const)
    data.set(new TextEncoder().encode(label), at);
  for (const [at, value] of [[4, 16036], [16, 16], [20, 65537], [24, 8000], [28, 16000], [32, 1048578], [40, 16000]] as const)
    view.setUint32(at, value, true);
  const audio = addSlideMedia(slide, { ...rect, kind: 'audio', data });
  setShapeMediaPlayback(audio, { bookmarks: [{ name: 'A & B', timeMs: 125 }, { name: 'End', timeMs: 700 }] });
  const caption = addSlideTextBox(slide, { ...rect, text: 'Caption' });
  setShapeAnimation(caption, { effect: 'fadeIn', durationMs: 300 });
  const id = getSlideAnimations(slide).find(s => s.targetShapeIds.includes(getShapeId(caption)))!.id!;
  return { deck, slide, id, trigger: getShapeId(audio), caption };
}

it('stores named triggers as a single editable timeline with a legacy click fallback', async () => {
  const { slide, deck, id, trigger } = sample();
  const patch = { trigger, bookmark: 'A & B' };
  const before = getSlideXmlString(slide);
  expect(writeEffectTiming(slide, id, { trigger, bookmark: 'Absent' })).toBe(false);
  expect(writeEffectTiming(slide, id, { bookmark: 'End' })).toBe(false);
  expect(writeEffectTiming(slide, id, patch, false)).toBe(true);
  expect(getSlideXmlString(slide)).toBe(before);
  expect(writeEffectTiming(slide, id, patch)).toBe(true);
  const bytes = await savePresentation(deck);
  const xml = strFromU8(unzipSync(bytes)['ppt/slides/slide1.xml']!);
  expect(xml).toMatch(/<mc:Choice Requires="p14">\s*<p:timing/u);
  expect(xml.split('<mc:Fallback>')[1]).not.toContain('bmkTgt');
  expect(xml).toContain('bmkName="A &amp; B"');
  const saved = getSlides(await loadPresentation(bytes))[0]!;
  expect(getSlideAnimationDetails(saved).filter(item => item.step.id === id)).toHaveLength(1);
  expect(readEffectTiming(saved, id)).toMatchObject(patch);
  expect(() => removeShape(getSlideShapes(saved)[0]!)).toThrow(/reference|timing/iu);
  expect(() => setShapeMediaPlayback(getSlideShapes(saved)[0]!, { bookmarks: [] })).toThrow(/referenced/iu);
  withTimingLifted(saved, id, () => updateSlideAnimation(saved, id, { durationMs: 550 }));
  expect(readEffectTiming(saved, id)).toMatchObject(patch);
  expect(writeEffectTiming(saved, id, { trigger, bookmark: 'End' })).toBe(true);
  expect(readEffectTiming(saved, id)?.bookmark).toBe('End');
  expect(writeEffectTiming(saved, id, { trigger })).toBe(true);
  expect(getSlideXmlString(saved)).not.toContain('bmkTgt');
  expect(readEffectTiming(saved, id)?.bookmark).toBeUndefined();
  expect(writeEffectTiming(saved, id, { trigger: null })).toBe(true);
  expect(readEffectTiming(saved, id)?.trigger).toBeNull();
});

it('retains an external fallback when editing the selected timing branch', async () => {
  const { slide, deck, id, trigger } = sample();
  writeEffectTiming(slide, id, { trigger, bookmark: 'End' });
  const files = unzipSync(await savePresentation(deck));
  const path = 'ppt/slides/slide1.xml';
  files[path] = strToU8(strFromU8(files[path]!).replace('<mc:Fallback>', '<mc:Fallback><!--legacy-only-->'));
  const copy = await loadPresentation(zipSync(files));
  const live = getSlides(copy)[0]!;
  expect(writeEffectTiming(live, id, { repeat: 3 })).toBe(true);
  expect(strFromU8(unzipSync(await savePresentation(copy))[path]!)).toContain('<!--legacy-only-->');
  expect(readEffectTiming(live, id)).toMatchObject({ bookmark: 'End', repeat: 3 });
});
