import { getParagraphPropertiesEffective } from './shape-paragraph.ts';
import type { PresentationData, SlideShapeData } from '../_internal-symbols.ts';

/**
 * Continue a list at the same nesting level. The style's start is the base of the list,
 * not the displayed ordinal of this paragraph.
 * @param presentation - Inheritance context.
 * @param shape - Text owner.
 * @param index - First paragraph to edit.
 * @param scheme - Requested DrawingML numbering format.
 * @returns The preceding list's explicit base, when present and compatible.
 */
export function precedingListStart(presentation: PresentationData, shape: SlideShapeData, index: number, scheme: string): number | undefined {
  if (index <= 0) return undefined;
  const current = getParagraphPropertiesEffective(presentation, shape, index);
  for (let p = index - 1; p >= 0; p--) {
    const { level, bullet } = getParagraphPropertiesEffective(presentation, shape, p);
    if (level > current.level) continue;
    if (level < current.level || typeof bullet !== 'object' || !bullet || !('autoNum' in bullet)) break;
    return bullet.autoNum === scheme ? bullet.startAt : undefined;
  }
  return undefined;
}
