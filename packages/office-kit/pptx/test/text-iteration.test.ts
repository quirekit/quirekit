import { expect, it } from 'vitest';
import {
  addTitleSlide, createPresentation, getSlideAnimations, getSlideShapes, getSlides, getSlideXmlString, loadPresentation,
  readEffectTiming, savePresentation, setShapeAnimation, updateSlideAnimation, withTimingLifted, writeEffectTiming,
} from '@quirekit/office-kit-pptx';

it('updates native word and letter intervals without changing a trigger, sibling or original timing id', async () => {
  const deck = createPresentation();
  const slide = addTitleSlide(deck, '一二三');
  const [title, subtitle] = getSlideShapes(slide);
  setShapeAnimation(title!, { effect: 'fadeIn', durationMs: 700 });
  setShapeAnimation(subtitle!, { effect: 'fadeOut' });
  const [a, b] = getSlideAnimations(slide);
  const before = getSlideXmlString(slide);
  const id = a!.id!;
  const iteration = { by: 'word' as const, intervalPercent: 13.125, backwards: true };
  for (const invalid of [{ by: 'letter' as const, intervalMs: -1 }, { ...iteration, intervalMs: 120 }])
    expect(writeEffectTiming(slide, id, { iteration: invalid })).toBe(false);
  expect(writeEffectTiming(slide, id, { iteration }, false)).toBe(true);
  expect(getSlideXmlString(slide)).toBe(before);
  expect(writeEffectTiming(slide, id, { iteration, trigger: b!.targetShapeIds[0]!, repeat: 2 })).toBe(true);
  expect(getSlideXmlString(slide)).toContain('tmPct val="13125"');
  withTimingLifted(slide, id, () => updateSlideAnimation(slide, id, { durationMs: 900 }));
  const loaded = getSlides(await loadPresentation(await savePresentation(deck)))[0]!;
  expect(readEffectTiming(loaded, id)).toMatchObject({ iteration, trigger: b!.targetShapeIds[0], repeat: 2 });
  expect(getSlideAnimations(loaded).find(step => step.id === b!.id)?.effect).toBe('fadeOut');
  expect(writeEffectTiming(loaded, id, { iteration: { by: 'letter', intervalMs: 65 } })).toBe(true);
  expect(getSlideXmlString(loaded)).toContain('tmAbs val="65"');
  expect(writeEffectTiming(loaded, id, { iteration: null })).toBe(true);
  expect(getSlideXmlString(loaded)).not.toContain('p:iterate');
  expect(readEffectTiming(loaded, id)).toMatchObject({ trigger: b!.targetShapeIds[0], repeat: 2 });
});
