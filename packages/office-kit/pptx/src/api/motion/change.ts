import { cloneElement } from '../../internal/xml/index.ts';
import { findSlideTimingElement, readSlideTiming, readTimingSteps } from '../fn/_animation-timing.ts';
import { attr, setAttr } from './tree.ts';
import { SLIDE_DOCUMENT, type SlideData } from '../_internal-symbols.ts';
import { commitSlideData, refreshSlideData } from '../fn/_helpers.ts';
import { readEffectTiming, writeEffectTiming } from './timing.ts';

/**
 * Make an interactive step temporarily addressable by main-sequence operations.
 * @param slide - Owning slide.
 * @param id - Unique time node.
 * @param change - A synchronous edit of this effect alone.
 * @returns The edit result, with timing restored on success or the original tree on failure.
 */
export function withTimingLifted<T>(slide: SlideData, id: number, change: () => T): T {
  const timing = readEffectTiming(slide, id);
  if (!timing || (!timing.iteration && !timing.rewind && timing.trigger === null && timing.repeat === null)) return change();
  const root = slide[SLIDE_DOCUMENT].root;
  const original = [...root.children];
  const sequence = timing.trigger === null ? null : findSlideTimingElement(slide);
  try {
    if (!writeEffectTiming(slide, id, { trigger: null, rewind: false, repeat: null, ...(timing.iteration && { iteration: null }) }))
      throw new Error('Cannot temporarily detach animation timing.');
    const result = change();
    // A removed effect has no slot to restore. For a triggered edit, keep the
    // original click groups and their ids, replacing only the affected cTn.
    if (!readEffectTiming(slide, id)) return result;
    if (!writeEffectTiming(slide, id, { repeat: timing.repeat, rewind: timing.rewind, ...(timing.iteration && { iteration: timing.iteration }) }))
      throw new Error('Cannot restore animation timing.');
    if (sequence) {
      const draft = cloneElement(sequence);
      const target = readTimingSteps(draft).find(item => item.step.id === id)?.cTn;
      const updated = readSlideTiming(slide).find(item => item.step.id === id)?.cTn;
      if (!target || !updated) throw new Error('Cannot restore the original animation group.');
      setAttr(updated, 'nodeType', attr(target, 'nodeType') ?? null);
      target.attrs = updated.attrs;
      target.children = updated.children;
      root.children = original.map(item => item === sequence ? draft : item);
      commitSlideData(slide);
      refreshSlideData(slide);
    }
    return result;
  } catch (error) {
    root.children = original;
    commitSlideData(slide);
    refreshSlideData(slide);
    throw error;
  }
}
