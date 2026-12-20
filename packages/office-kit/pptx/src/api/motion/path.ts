import { motionBehavior } from '../../internal/presentationml/motion/behavior.ts';
import { motionPathGeometry } from '../../internal/presentationml/motion/geometry.ts';
import type { MotionPathGeometry } from '../../internal/presentationml/motion/types.ts';
import { attr, qname } from '../../internal/xml/index.ts';
import type { SlideData } from '../_internal-symbols.ts';
import { readSlideTiming } from '../fn/_animation-timing.ts';
import { commitSlideData, refreshSlideData } from '../fn/_helpers.ts';

/**
 * Replace geometry alone, leaving the effect, trigger, and all time references in place.
 * @param slide - Owning slide.
 * @param id - Unique time node id.
 * @param options - Preset or custom commands.
 */
export function updateMotionPath(slide: SlideData, id: number, options: MotionPathGeometry): void {
  const path = motionPathGeometry(options);
  const step = readSlideTiming(slide).find(item => item.step.id === id);
  const match = step?.step.path && motionBehavior(step.cTn);
  if (!match) throw new RangeError('Choose an editable motion path on this slide.');
  const index = match.motion.attrs.findIndex(a => !a.name.namespaceURI && a.name.localName === 'path');
  match.motion.attrs[index] = attr(qname('', 'path', ''), path);
  commitSlideData(slide);
  refreshSlideData(slide);
}
