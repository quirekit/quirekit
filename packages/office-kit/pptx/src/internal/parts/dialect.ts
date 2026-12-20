import { NS, parseXml, serializeXml, walkElements, type QName, type XmlDocument } from '../xml/index.ts';
import type { Part } from './package.ts';

const encoder = new TextEncoder(), decoder = new TextDecoder();
const strictBase = 'http://purl.oclc.org/ooxml/';
const ordinary = 'http://schemas.openxmlformats.org/';
const strictRels = strictBase + 'officeDocument/relationships';
const importNames = new Map([
  'presentationml/main', 'drawingml/main', 'drawingml/chart', 'drawingml/chartDrawing',
  'drawingml/diagram', 'drawingml/picture', 'drawingml/lockedCanvas', 'drawingml/table',
  'officeDocument/relationships', 'officeDocument/math', 'officeDocument/extendedProperties',
  'officeDocument/customProperties', 'officeDocument/docPropsVTypes', 'presentationml/ole',
].map(suffix => [strictBase + suffix, ordinary + suffix.replace('/', '/2006/')]));
const exportNames = new Map([...importNames].map(([strict, model]) => [model, strict]));
const exceptions = new Map([
  ['extendedProperties', 'extended-properties'], ['customProperties', 'custom-properties'],
]);

/** @param value - Relationship type. @param output - Emit strict names. @returns Type in the selected dialect. */
function relationship(value: string, output: boolean): string {
  const thumbnail = NS.relationships + '/metadata/thumbnail';
  if (output && value === thumbnail) return strictRels + '/metadata/thumbnail';
  if (!output && value === strictRels + '/metadata/thumbnail') return thumbnail;
  const prefix = (output ? NS.officeDocRels : strictRels) + '/';
  if (!value.startsWith(prefix)) return value;
  const suffix = value.slice(prefix.length);
  const alias = output ? [...exceptions].find(pair => pair[1] === suffix)?.[0] : exceptions.get(suffix);
  return (output ? strictRels : NS.officeDocRels) + '/' + (alias ?? suffix);
}

/**
 * Translate semantic names only. Text runs, external targets, extension payloads
 * and URI-looking values in ordinary attributes belong to the document.
 * @param doc - Parsed Office part.
 * @param output - Map back to the input dialect when saving.
 * @returns Serialized part with the same prefixes and namespace scopes.
 */
function translate(doc: XmlDocument, output: boolean): Uint8Array {
  const names = output ? exportNames : importNames;
  /** @param name - Qualified name. @returns Name with its original prefix. */
  const translateName = (name: QName) => ({ ...name, namespaceURI: names.get(name.namespaceURI) ?? name.namespaceURI });
  walkElements(doc.root, node => {
    const uri = node.name.namespaceURI;
    const graphic = node.name.localName === 'graphicData' && (uri === NS.dml || uri === strictBase + 'drawingml/main');
    const link = node.name.localName === 'Relationship' && uri === NS.relationships;
    node.name = translateName(node.name);
    for (const [key, value] of node.prefixDecls) node.prefixDecls.set(key, names.get(value) ?? value);
    node.attrs = node.attrs.map(item => {
      let value = item.value;
      if (!item.name.namespaceURI) {
        if (link && item.name.localName === 'Type') value = relationship(value, output);
        if (graphic && item.name.localName === 'uri') value = names.get(value) ?? value;
      }
      return { name: translateName(item.name), value };
    });
  });
  return encoder.encode(serializeXml(doc));
}

/** @param part - Package entry. @returns Whether the part uses Office markup supported by this translator. */
function recognized(part: Part): boolean {
  return /\.rels$/iu.test(part.name) || (/^\/(ppt|docProps)\/.+\.xml$/iu.test(part.name) &&
    /^application\/vnd\.(?:openxmlformats-officedocument|ms-office|ms-powerpoint)\./u.test(part.contentType));
}

/**
 * Keep a byte-preserving reverse mapping for untouched parts, including history
 * snapshots. New or edited parts have a different byte identity.
 * @param parts - Validated package parts to project into the shared model.
 * @returns Strict writer or undefined for ordinary presentations.
 */
export function strictWriter(parts: readonly Part[]) {
  const main = parts.find(part => part.name.toLowerCase() === '/ppt/presentation.xml');
  if (!main) return;
  const text = decoder.decode(main.data);
  if (!text.includes(strictBase) || parseXml(text).root.name.namespaceURI !== strictBase + 'presentationml/main') return;
  const originals = new WeakMap<Uint8Array, Uint8Array>();
  for (const part of parts) {
    if (!recognized(part)) continue;
    const input = decoder.decode(part.data);
    if (!input.includes(strictBase)) {
      originals.set(part.data, part.data);
      continue;
    }
    const data = translate(parseXml(input), false);
    originals.set(data, part.data);
    part.data = data;
  }
  /** @param part - Current or snapshotted entry. @returns Bytes to put in the Strict archive. */
  return (part: Part): Uint8Array => {
    const unchanged = originals.get(part.data);
    if (unchanged) return unchanged;
    if (!recognized(part)) return part.data;
    const xml = decoder.decode(part.data);
    return xml.includes(ordinary) ? translate(parseXml(xml), true) : part.data;
  };
}
