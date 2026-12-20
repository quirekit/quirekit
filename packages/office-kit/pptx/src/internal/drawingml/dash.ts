import { oneOf } from '../bounds.ts';
import { LINE_DASHES } from '../enum-values.ts';
import { attr, elem, firstChildElement, getAttrValue, NS, qname, type XmlElement } from '../xml/index.ts';
import type { LineDash } from './stroke.ts';

/** @param value - Multiple of the line width.
 * @returns A positive DrawingML percentage measured in thousandths of one percent. */
function percentage(value: number): string {
  const encoded = Math.round(value * 100000);
  if (!Number.isFinite(value) || encoded < 1 || encoded > 2147483647)
    throw new RangeError('Use positive dash and gap lengths representable in DrawingML.');
  return String(encoded);
}

/** @param pattern - Preset or alternating dash and space lengths measured in stroke widths.
 * @returns A complete dash choice, validated before any change to the existing line. */
export function buildDash(pattern: LineDash | readonly number[]): XmlElement {
  if (typeof pattern === 'string') {
    oneOf(pattern, LINE_DASHES, 'setShapeStrokeDash: dash');
    return elem(qname('a', 'prstDash', NS.dml), { attrs: [attr(qname('', 'val', ''), pattern)] });
  }
  if (!Array.isArray(pattern) || !pattern.length || pattern.length % 2)
    throw new RangeError('Supply one or more dash and gap pairs.');
  const children: XmlElement[] = [];
  for (let i = 0; i < pattern.length; i += 2) {
    children.push(elem(qname('a', 'ds', NS.dml), { attrs: [
      attr(qname('', 'd', ''), percentage(pattern[i]!)),
      attr(qname('', 'sp', ''), percentage(pattern[i + 1]!)),
    ] }));
  }
  return elem(qname('a', 'custDash', NS.dml), { children });
}

/** @param line - Direct or theme-resolved DrawingML line.
 * @returns The stored preset or complete alternating lengths. A malformed pattern has no usable cadence. */
export function readDash(line: XmlElement): LineDash | number[] | null {
  const custom = firstChildElement(line, qname('a', 'custDash', NS.dml));
  if (!custom) {
    const preset = firstChildElement(line, qname('a', 'prstDash', NS.dml));
    return preset ? getAttrValue(preset, qname('', 'val', '')) as LineDash | null : null;
  }
  const pattern: number[] = [];
  for (const child of custom.children) {
    if (child.kind !== 'element' || child.name.namespaceURI !== NS.dml || child.name.localName !== 'ds') continue;
    for (const name of ['d', 'sp']) {
      const raw = getAttrValue(child, qname('', name, ''));
      if (!raw) return null;
      const value = raw.endsWith('%') ? Number(raw.slice(0, -1)) / 100 : Number(raw) / 100000;
      if (!Number.isFinite(value) || value <= 0 || value > 2147483647 / 100000) return null;
      pattern.push(value);
    }
  }
  return pattern.length ? pattern : null;
}
