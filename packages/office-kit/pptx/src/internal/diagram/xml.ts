import { v4 } from 'uuid';
import { NS, attr, elem, firstChildElement, getAttrValue, qname, text, textContent, walkElements, type XmlElement, type XmlNode } from '../xml/index.ts';

export const dsp = 'http://schemas.microsoft.com/office/drawing/2008/diagram';
export const cacheType = 'http://schemas.microsoft.com/office/2007/relationships/diagramDrawing';

/** @returns A native diagram point or connection identifier. */
export const identity = () => '{' + v4().toUpperCase() + '}';

/** @param local - Local name. @returns Diagram element name. */
export const dgm = (local: string) => qname('dgm', local, NS.diagram);

/** @param element - XML element. @param key - Unqualified attribute. @returns Its value or an empty string. */
export const get = (element: XmlElement | null | undefined, key: string) =>
  element ? getAttrValue(element, qname('', key, '')) ?? '' : '';

/** @param element - XML element. @param key - Unqualified name. @param value - New attribute value. */
export function put(element: XmlElement, key: string, value: string): void {
  element.attrs = element.attrs.filter(a => a.name.namespaceURI || a.name.localName !== key);
  element.attrs.push(attr(qname('', key, ''), value));
}

/** @param local - Qualified name. @param values - Attributes. @param children - Nested nodes. @returns A diagram or drawing element. */
export function node(local: string, values: Record<string, string | number> = {}, children: XmlNode[] = []) {
  const [prefix, name] = local.split(':');
  return elem(qname(prefix!, name!, prefix === 'dgm' ? NS.diagram : prefix === 'a' ? NS.dml : dsp), {
    attrs: Object.entries(values).map(([key, value]) => attr(qname('', key, ''), String(value))), children,
  });
}

/** @param root - Containing point, data model or cache. @param ns - Namespace. @param key - Local name. @returns Matching descendants in XML order. */
export function descendants(root: XmlElement, ns: string, key: string) {
  const result: XmlElement[] = [];
  walkElements(root, child => {
    if (child.name.namespaceURI === ns && child.name.localName === key) result.push(child);
  });
  return result;
}

/** @param point - Data or cached shape. @returns Its DrawingML text run elements, preserving their styles. */
export function runs(point: XmlElement) {
  const body = firstChildElement(point, dgm('t')) ?? firstChildElement(point, qname('dsp', 'txBody', dsp));
  return body ? descendants(body, NS.dml, 't') : [];
}

/** @param point - Native point or cache shape. @returns Visible text, excluding properties and extensions. */
export const label = (point: XmlElement) => runs(point).map(textContent).join('');

/** @param value - New label. @returns A single text paragraph with no local style overrides. */
export const paragraph = (value: string) => node('a:p', {}, [node('a:r', {}, [node('a:t', {}, [text(value)])])]);
