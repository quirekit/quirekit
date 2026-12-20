import { NS, attr as attribute, elem, qname, type XmlElement, type XmlNode } from '../../internal/xml/index.ts';

/** @param local - Local name. @param attrs - Plain attributes. @param children - Child nodes. @returns A presentation element. */
export function element(local: string, attrs: Record<string, string> = {}, children: XmlElement[] = []): XmlElement {
  return elem(qname('p', local, NS.pml), {
    attrs: Object.entries(attrs).map(([name, value]) => attribute(qname('', name, ''), value)),
    children,
  });
}

/** @param node - Parent. @param name - Local name. @returns First matching presentation child. */
export function child(node: XmlNode | null | undefined, name: string) {
  return node?.kind === 'element' ? node.children.find((item): item is XmlElement =>
    item.kind === 'element' && item.name.namespaceURI === NS.pml && item.name.localName === name) : undefined;
}

/** @param node - Node. @param name - Attribute. @returns Unqualified value. */
export function attr(node: XmlNode | null | undefined, name: string) {
  return node?.kind === 'element' ? node.attrs.find(a => !a.name.namespaceURI && a.name.localName === name)?.value : undefined;
}

/** @param node - Node. @param name - Attribute. @param value - New value, null to remove. */
export function setAttr(node: XmlElement, name: string, value: string | null): void {
  node.attrs = node.attrs.filter(a => a.name.namespaceURI || a.name.localName !== name);
  if (value !== null) node.attrs.push(attribute(qname('', name, ''), value));
}

/** @param root - Search root. @param match - Node test. @returns Ancestors and matching descendant. */
export function findPath(root: XmlElement, match: (node: XmlElement) => boolean): XmlElement[] | null {
  if (match(root)) return [root];
  for (const item of root.children) {
    if (item.kind !== 'element' || item.name.namespaceURI !== NS.pml) continue;
    const path = findPath(item, match);
    if (path) return [root, ...path];
  }
  return null;
}

/** @param shapeId - Shape. @returns A condition naming a click on that shape. */
export const clickOn = (shapeId: number) =>
  element('cond', { evt: 'onClick', delay: '0' }, [element('tgtEl', {}, [element('spTgt', { spid: String(shapeId) })])]);
