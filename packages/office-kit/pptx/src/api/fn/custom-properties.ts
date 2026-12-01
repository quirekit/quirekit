// Custom document properties (`/docProps/custom.xml`).

import { PACKAGE_ROOT, emptyRels, nextRelId, partName, partNamesEqual, resolveTarget } from '../../internal/opc/index.ts';
import { REL_TYPES } from '../../internal/presentationml/index.ts';
import { type XmlElement, elem, parseXml, qname, serializeXml, text as textNode } from '../../internal/xml/index.ts';
import { INTERNAL_PACKAGE, type PresentationData } from '../_internal-symbols.ts';
import { decode, encode } from './_helpers.ts';

const NS_CUSTOM = 'http://schemas.openxmlformats.org/officeDocument/2006/custom-properties';
const NS_VT = 'http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes';
const CUSTOM_PART_NAME = partName('/docProps/custom.xml');
const CUSTOM_CONTENT_TYPE = 'application/vnd.openxmlformats-officedocument.custom-properties+xml';
// Every custom property carries this format id; property ids start at 2.
const FMTID = '{D5CDD505-2E9C-101B-9397-08002B2CF9AE}';

/** @param pres - Presentation. @returns The custom-properties part the package root points at, or null. */
const customPart = (pres: PresentationData) => {
  const pkg = pres[INTERNAL_PACKAGE];
  for (const rel of pkg.rootRels()?.items ?? []) {
    if (rel.type !== REL_TYPES.customProperties || rel.targetMode !== 'Internal') continue;
    const part = pkg.getPart(resolveTarget(PACKAGE_ROOT, rel.target));
    if (part) return part;
  }
  return null;
};

/** @param element - Element. @returns Its text, joined across text children. */
const textOf = (element: XmlElement): string =>
  element.children.map((child) => (child.kind === 'text' ? child.data : child.kind === 'element' ? textOf(child) : '')).join('');

/** @param element - Element. @returns Its attribute value by local name, or null. */
const attribute = (element: XmlElement, local: string): string | null =>
  element.attrs.find((attr) => attr.name.localName === local)?.value ?? null;

/**
 * Reads `/docProps/custom.xml`: each property's name and value as text, whatever its value type. Returns an empty object
 * when the package has no custom-properties part.
 */
export const getCustomProperties = (pres: PresentationData): Readonly<Record<string, string>> => {
  const part = customPart(pres);
  if (!part) return {};
  const values: Record<string, string> = {};
  for (const child of parseXml(decode(part.data)).root.children) {
    if (child.kind !== 'element' || child.name.localName !== 'property') continue;
    const name = attribute(child, 'name');
    if (name !== null) values[name] = textOf(child);
  }
  return values;
};

/**
 * Sets one custom property as a string (`vt:lpwstr`), or removes it with null. Creates `/docProps/custom.xml` with its
 * content type and package-root relationship when the package has none.
 */
export const setCustomProperty = (pres: PresentationData, name: string, value: string | null): void => {
  const pkg = pres[INTERNAL_PACKAGE];
  const part = customPart(pres);
  const doc = part
    ? parseXml(decode(part.data))
    : { kind: 'document' as const, decl: null, prolog: [], root: elem(qname('', 'Properties', NS_CUSTOM), { prefixDecls: new Map([['', NS_CUSTOM], ['vt', NS_VT]]), children: [] }), epilog: [] };
  const properties = doc.root.children.filter((child): child is XmlElement => child.kind === 'element' && child.name.localName === 'property');
  const existing = properties.find((property) => attribute(property, 'name') === name);
  if (value === null) {
    if (!existing) return;
    doc.root.children = doc.root.children.filter((child) => child !== existing);
  } else {
    const content = elem(qname('vt', 'lpwstr', NS_VT), { children: [textNode(value)] });
    if (existing) existing.children = [content];
    else {
      const pid = Math.max(1, ...properties.map((property) => Number(attribute(property, 'pid') ?? 1))) + 1;
      doc.root.children.push(elem(qname('', 'property', NS_CUSTOM), {
        attrs: [
          { name: qname('', 'fmtid', ''), value: FMTID },
          { name: qname('', 'pid', ''), value: String(pid) },
          { name: qname('', 'name', ''), value: name },
        ],
        children: [content],
      }));
    }
  }
  const bytes = encode(serializeXml(doc));
  if (part) {
    part.data = bytes;
    return;
  }
  pkg.removePart(CUSTOM_PART_NAME);
  pkg.contentTypes.overrides = pkg.contentTypes.overrides.filter((o) => !partNamesEqual(o.partName, CUSTOM_PART_NAME));
  pkg.contentTypes.overrides.push({ partName: CUSTOM_PART_NAME, contentType: CUSTOM_CONTENT_TYPE });
  pkg.addPart(CUSTOM_PART_NAME, CUSTOM_CONTENT_TYPE, bytes);
  const rootRels = pkg.rootRels() ?? emptyRels();
  rootRels.items = rootRels.items.filter((r) => r.type !== REL_TYPES.customProperties);
  rootRels.items.push({ id: nextRelId(rootRels.items.map((r) => r.id)), type: REL_TYPES.customProperties, target: 'docProps/custom.xml', targetMode: 'Internal' });
  pkg.setRootRels(rootRels);
};
