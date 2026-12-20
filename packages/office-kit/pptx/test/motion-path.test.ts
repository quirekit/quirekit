import { describe, expect, it } from 'vitest';
import {
  addContentSlide, createPresentation, getSlideAnimations, getSlideShapes, getSlides, getSlideXmlString,
  loadPresentation, motionPathGeometry, readEffectTiming, removeSlideAnimation, savePresentation,
  setShapeAnimation, setShapeMotionPath, updateMotionPath, updateSlideAnimation, withTimingLifted, writeEffectTiming,
} from '@quirekit/office-kit-pptx';

/** @returns A title and body with stable ids in a new deck. */
function fixture() {
  const deck = createPresentation();
  addContentSlide(deck, { title: 'Title', body: 'Button' });
  const slide = getSlides(deck)[0]!;
  return { deck, slide, title: getSlideShapes(slide)[0]! };
}

describe('native motion and timing', () => {
  it('edits a path in place inside a mixed sequence and reopens it', async () => {
    const { deck, slide, title } = fixture();
    setShapeAnimation(title, { effect: 'fadeIn' });
    setShapeMotionPath(title, { path: 'arc', direction: 'up', start: 'afterPrevious', delayMs: 120 });
    const step = getSlideAnimations(slide)[1]!;
    expect(step.playable).toBe(true);
    expect(step.path).toBe(motionPathGeometry({ path: 'arc', direction: 'up' }));
    expect(step.durationMs).toBe(1000);
    const path = 'M 0 0 C 0.1 -0.2 0.3 -0.3 0.4 0 E';
    updateMotionPath(slide, step.id!, { path });
    updateSlideAnimation(slide, step.id!, { durationMs: 2400 });
    const copy = getSlides(await loadPresentation(await savePresentation(deck)))[0]!;
    expect(getSlideAnimations(copy)[1]).toMatchObject({ id: step.id, path, durationMs: 2400, start: 'afterPrevious', delayMs: 120 });
    expect(getSlideXmlString(copy)).not.toContain('animRot');
    removeSlideAnimation(copy, step.id!);
    expect(getSlideAnimations(copy).map(item => item.effect)).toEqual(['fadeIn']);
  });

  it('retimes the first of two triggered effects without changing click order or unrelated time ids', async () => {
    const { deck, slide, title } = fixture();
    setShapeMotionPath(title, { path: 'line' });
    setShapeAnimation(title, { effect: 'fadeIn' });
    const ids = getSlideAnimations(slide).map(step => step.id!);
    for (const id of ids) expect(writeEffectTiming(slide, id, { trigger: 3, repeat: 3 })).toBe(true);
    const before = getSlideXmlString(slide);
    const id = ids[0]!;
    expect(() => withTimingLifted(slide, id, () => updateSlideAnimation(slide, id, { durationMs: -1 }))).toThrow();
    expect(getSlideXmlString(slide)).toBe(before);
    withTimingLifted(slide, id, () => updateSlideAnimation(slide, id, { durationMs: 750 }));
    const copy = getSlides(await loadPresentation(await savePresentation(deck)))[0]!;
    expect(getSlideAnimations(copy).map(step => step.id)).toEqual(ids);
    expect(getSlideAnimations(copy)[0]).toMatchObject({ durationMs: 750, sequence: 'interactiveSeq' });
    expect(readEffectTiming(copy, id)).toMatchObject({ trigger: 3, repeat: 3 });
    expect(getSlideXmlString(copy).match(/<p:cTn id="[0-9]+"/g)).toEqual(before.match(/<p:cTn id="[0-9]+"/g));
  });

  it('keeps a trigger, fractional repeat and rewind through geometry changes and rejects invalid targets', async () => {
    const { deck, slide, title } = fixture();
    setShapeMotionPath(title, { path: 'line' });
    const id = getSlideAnimations(slide)[0]!.id!;
    const options = { trigger: 3, repeat: 0.5, rewind: true };
    expect(writeEffectTiming(slide, id, options)).toBe(true);
    updateMotionPath(slide, id, { path: 'triangle' });
    const copy = getSlides(await loadPresentation(await savePresentation(deck)))[0]!;
    expect(readEffectTiming(copy, id)).toEqual(options);
    expect(getSlideAnimations(copy)[0]?.path).toContain('Z E');
    const before = getSlideXmlString(copy);
    expect(writeEffectTiming(copy, id, { trigger: 2, repeat: 2 })).toBe(false);
    expect(writeEffectTiming(copy, id, { trigger: 99 })).toBe(false);
    expect(() => updateMotionPath(copy, id, { path: 'M 0 0 L 99 1 E' })).toThrow();
    expect(getSlideXmlString(copy)).toBe(before);
    expect(writeEffectTiming(copy, id, { trigger: null, repeat: 'untilNextClick', rewind: false })).toBe(true);
    expect(readEffectTiming(copy, id)).toEqual({ trigger: null, repeat: 'untilNextClick', rewind: false });
  });
});
