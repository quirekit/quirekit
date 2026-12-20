import { NS, attr, elem, firstChildElement, getAttrValue, insertChildByRank, qname, type XmlElement } from '../../internal/xml/index.ts';
import { INTERNAL_PACKAGE, type PresentationData } from '../_internal-symbols.ts';
import { commitPartDoc, readPartDoc } from '../fn/_part-placeholders.ts';
import { requireMaster } from '../fn/slide-masters.ts';
import type { MasterTypography, MasterTextStyle } from './types.ts';

const roles = ['title', 'body', 'other'] as const;
const levels = Array.from({ length: 9 }, (_, i) => 'lvl' + (i + 1) + 'pPr');
const fills = ['noFill', 'solidFill', 'gradFill', 'blipFill', 'pattFill', 'grpFill'];
const runOrder = ['ln', ...fills, 'effectLst', 'effectDag', 'highlight', 'uLnTx', 'uLn', 'uFillTx', 'uFill', 'latin', 'ea', 'cs', 'sym', 'hlinkClick', 'hlinkMouseOver', 'rtl', 'extLst'];

/** @param patch - Explicit changes. */
export function validateTypography(patch: MasterTypography): void {
  if (patch.font !== undefined && (!patch.font.trim() || patch.font.length > 128)) throw new RangeError('Invalid master font.');
  if (patch.color !== undefined && !/^#[0-9a-f]{6}$/iu.test(patch.color)) throw new RangeError('Use #RRGGBB text color.');
  if (patch.size !== undefined && !(patch.size >= 1 && patch.size <= 400)) throw new RangeError('Use 1 to 400 points.');
}

/**
 * @param owner - Existing property container.
 * @param name - Required property.
 * @param order - Schema order for optional siblings.
 * @param presentation - Whether to use PresentationML instead of DrawingML.
 * @returns The existing or newly inserted element.
 */
function ensure(owner: XmlElement, name: string, order: string[], presentation = false) {
  const key = presentation ? qname('p', name, NS.pml) : qname('a', name, NS.dml);
  const found = firstChildElement(owner, key);
  if (found) return found;
  const item = elem(key);
  insertChildByRank(owner, item, child => order.indexOf(child.name.localName));
  return item;
}

/** @param owner - Optional element. @param name - Unqualified attribute. @returns Its value, if present. */
const value = (owner: XmlElement | null, name: string) => owner ? getAttrValue(owner, qname('', name, '')) : null;

/** @param owner - Element. @param name - Attribute. @param content - Replacement. */
function set(owner: XmlElement, name: string, content: string): void {
  owner.attrs = owner.attrs.filter(item => item.name.namespaceURI || item.name.localName !== name);
  owner.attrs.push(attr(qname('', name, ''), content));
}

/** @param deck - Presentation. @param master - Master part name. @returns Level overrides, with inherited properties omitted. */
export function getMasterTextStyles(deck: PresentationData, master: string): MasterTextStyle[] {
  const { doc } = readPartDoc(deck[INTERNAL_PACKAGE], requireMaster(deck, master));
  const styles = firstChildElement(doc.root, qname('p', 'txStyles', NS.pml));
  const out: MasterTextStyle[] = [];
  for (const role of roles) {
    const group = styles && firstChildElement(styles, qname('p', role + 'Style', NS.pml));
    if (!group) continue;
    levels.forEach((key, index) => {
      const level = firstChildElement(group, qname('a', key, NS.dml));
      const props = level && firstChildElement(level, qname('a', 'defRPr', NS.dml));
      if (!props) return;
      const font = value(firstChildElement(props, qname('a', 'latin', NS.dml)), 'typeface');
      const fill = firstChildElement(props, qname('a', 'solidFill', NS.dml));
      const color = value(fill && firstChildElement(fill, qname('a', 'srgbClr', NS.dml)), 'val');
      const size = value(props, 'sz'), bold = value(props, 'b');
      out.push({ role, level: index + 1, ...(font && { font }), ...(color && { color: '#' + color }),
        ...(size && { size: Number(size) / 100 }), ...(bold !== null && { bold: ['true', '1', 'on'].includes(bold) }) });
    });
  }
  return out;
}

/** @param deck - Presentation. @param master - Master part. @param patch - Explicit changes to a single level. */
export function setMasterTextStyle(deck: PresentationData, master: string, patch: MasterTextStyle): void {
  validateTypography(patch);
  if (!roles.includes(patch.role) || !Number.isInteger(patch.level) || !levels[patch.level - 1]) throw new RangeError('Choose level 1–9.');
  const part = readPartDoc(deck[INTERNAL_PACKAGE], requireMaster(deck, master));
  const styles = ensure(part.doc.root, 'txStyles', ['txStyles', 'extLst'], true);
  const group = ensure(styles, patch.role + 'Style', ['titleStyle', 'bodyStyle', 'otherStyle', 'extLst'], true);
  const level = ensure(group, levels[patch.level - 1]!, [...levels, 'extLst']);
  const props = ensure(level, 'defRPr', ['defRPr', 'extLst']);
  if (patch.size !== undefined) set(props, 'sz', String(Math.round(patch.size * 100)));
  if (patch.bold !== undefined) set(props, 'b', patch.bold ? '1' : '0');
  if (patch.font) for (const key of ['latin', 'ea']) set(ensure(props, key, runOrder), 'typeface', patch.font);
  if (patch.color) {
    props.children = props.children.filter(c => c.kind !== 'element' || c.name.namespaceURI !== NS.dml || !fills.includes(c.name.localName));
    const solid = ensure(props, 'solidFill', runOrder);
    set(ensure(solid, 'srgbClr', ['srgbClr']), 'val', patch.color.slice(1).toUpperCase());
  }
  commitPartDoc(part);
}
