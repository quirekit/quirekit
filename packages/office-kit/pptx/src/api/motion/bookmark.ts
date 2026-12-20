import { NS, attr as attribute, elem, firstChildElement, qname, type XmlElement } from '../../internal/xml/index.ts';
import type { SlideData } from '../_internal-symbols.ts';
import { getShapeMediaPlayback } from '../fn/media.ts';
import { findShapeById } from '../fn/shape-slide-read.ts';
import { attr, child, clickOn, element } from './tree.ts';

const target = qname('p14', 'bmkTgt', NS.p14);

/** @param sequence - Interactive sequence time node. @returns A single supported trigger, or null for an opaque condition. */
export function triggerOf(sequence: XmlElement) {
  const list = child(sequence, 'stCondLst');
  const condition = child(list, 'cond');
  const container = child(condition, 'tgtEl');
  if (!container || list?.children.filter(c => c.kind === 'element').length !== 1) return null;
  const mark = firstChildElement(container, target);
  const click = child(container, 'spTgt');
  const trigger = Number(attr(mark ?? click, 'spid'));
  if (!Number.isSafeInteger(trigger) || trigger <= 0 || (click && mark)) return null;
  if (mark) {
    const bookmark = attr(mark, 'bmkName');
    return bookmark ? { trigger, bookmark } : null;
  }
  return attr(condition, 'evt') === 'onClick' ? { trigger } : null;
}

/**
 * @param slide - Source slide for the effect.
 * @param id - Media shape id.
 * @param name - Exact bookmark name, not an offset or display index.
 * @returns Whether the name resolves uniquely in the source clip.
 */
export function knownBookmark(slide: SlideData, id: number, name: string): boolean {
  const shape = findShapeById(slide, id);
  if (!shape || !name) return false;
  try {
    return getShapeMediaPlayback(shape)?.bookmarks?.filter(mark => mark.name === name).length === 1;
  } catch { return false; }
}

/** @param shape - Trigger shape. @param name - Optional bookmark. @returns A click or named media condition. */
export function startOn(shape: number, name?: string) {
  if (!name) return clickOn(shape);
  const mark = elem(target, {
    attrs: [attribute(qname('', 'spid', ''), String(shape)), attribute(qname('', 'bmkName', ''), name)],
    prefixDecls: new Map([['p14', NS.p14]]),
  });
  return element('cond', { evt: 'onClick', delay: '0' }, [element('tgtEl', {}, [mark])]);
}
