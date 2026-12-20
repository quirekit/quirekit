import { NS, type XmlElement } from '../../internal/xml/index.ts';
import { attr, child, element } from './tree.ts';
import type { TextIteration } from './types.ts';

/** @param node - Common time node. @returns Editable, well-formed text iteration or undefined for unknown modes. */
export function textIteration(node: XmlElement): TextIteration | undefined {
  const current = child(node, 'iterate');
  if (!current) return;
  const type = attr(current, 'type');
  if (type !== 'lt' && type !== 'wd') return;
  const abs = child(current, 'tmAbs'), pct = child(current, 'tmPct');
  if (!!abs === !!pct) return;
  const raw = attr(abs ?? pct, 'val');
  if (!raw) return;
  const value = pct && raw.endsWith('%') ? Number(raw.slice(0, -1)) * 1000 : Number(raw);
  if (!Number.isSafeInteger(value) || value < 0 || value > 4294967295) return;
  return {
    by: type === 'lt' ? 'letter' : 'word',
    ...(abs ? { intervalMs: value } : { intervalPercent: value / 1000 }),
    ...(['true', '1'].includes(attr(current, 'backwards') ?? '') && { backwards: true }),
  };
}

/**
 * @param node - Detached effect.
 * @param option - Complete text build or null to clear.
 * @returns Whether the change can be made without replacing foreign iteration rules.
 */
export function updateIteration(node: XmlElement, option: TextIteration | null): boolean {
  const current = child(node, 'iterate');
  if (current) {
    const children = current.children.filter(item => item.kind === 'element');
    const matches = node.children.filter(item => item.kind === 'element' && item.name.namespaceURI === NS.pml && item.name.localName === 'iterate');
    if (!textIteration(node) || matches.length !== 1 || children.length !== 1 ||
        current.attrs.some(a => a.name.namespaceURI || !['type', 'backwards'].includes(a.name.localName)) ||
        children[0]!.attrs.some(a => a.name.namespaceURI || a.name.localName !== 'val')) return false;
  }
  if (option === null) {
    if (current) node.children.splice(node.children.indexOf(current), 1);
    return true;
  }
  const { by, intervalMs, intervalPercent, backwards } = option;
  if ((by !== 'letter' && by !== 'word') || (backwards !== undefined && typeof backwards !== 'boolean') ||
    (intervalMs === undefined) === (intervalPercent === undefined)) return false;
  const raw = intervalMs ?? intervalPercent! * 1000;
  const value = Math.round(raw);
  if (!Number.isSafeInteger(value) || value < 0 || value > 4294967295 || Math.abs(raw - value) > 1e-6) return false;
  const next = element('iterate', { type: by === 'letter' ? 'lt' : 'wd', ...(backwards && { backwards: '1' }) }, [
    element(intervalMs === undefined ? 'tmPct' : 'tmAbs', { val: String(value) }),
  ]);
  // Common timing requires iterate after endSync and before either child list.
  const index = node.children.findIndex(item => item.kind === 'element' && item.name.namespaceURI === NS.pml &&
    ['iterate', 'childTnLst', 'subTnLst', 'extLst'].includes(item.name.localName));
  node.children.splice(index < 0 ? node.children.length : index, current ? 1 : 0, next);
  return true;
}
