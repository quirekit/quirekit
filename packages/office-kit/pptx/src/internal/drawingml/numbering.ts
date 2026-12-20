import { getAttrValue, qname, type XmlElement } from '../xml/index.ts';
import type { BulletStyle } from './text-body-mutation.ts';

/**
 * Keep a missing start distinct from a restart at one, including in the effective style.
 * @param element - The paragraph's auto-number definition.
 * @returns The marker or null if no scheme was supplied.
 */
export function readAutoNumber(element: XmlElement): BulletStyle | null {
  const autoNum = getAttrValue(element, qname('', 'type', ''));
  if (!autoNum) return null;
  const startAt = Number(getAttrValue(element, qname('', 'startAt', '')));
  if (Number.isInteger(startAt) && startAt >= 1 && startAt <= 32767) return { autoNum, startAt };
  return autoNum === 'arabicPeriod' ? 'number' : { autoNum };
}
