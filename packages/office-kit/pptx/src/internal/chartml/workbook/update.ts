import { PACKAGE_ROOT, parseRels, partName, readZip, relsPartNameFor, resolveTarget, toZipPath, writeZip, type PartName } from '../../opc/index.ts';
import { NS, allChildElements, firstChildElement, getAttrValue, parseXml, qname, serializeXml, type XmlElement } from '../../xml/index.ts';
import { planWorkbook } from './plan.ts';
import { editWorksheet, workbookNamespace } from './worksheet.ts';

const limits = {
  maxEntries: 4096, maxTotalUncompressedBytes: 64 * 1024 * 1024,
  maxXmlPartBytes: 16 * 1024 * 1024, maxTotalXmlBytes: 48 * 1024 * 1024,
};

/**
 * Follow the worksheet relationship rather than assuming a sheet name or part order.
 * @param bytes - Original workbook archive.
 * @param original - Original chart.
 * @param edited - Detached chart whose addresses are to be rebound.
 * @returns New workbook bytes, preserving every untouched part.
 */
export function updateWorkbook(bytes: Uint8Array, original: XmlElement, edited: XmlElement) {
  const {sheet,cells} = planWorkbook(original,edited);
  if (!sheet) return bytes;
  const {entries} = readZip(bytes,{limits});
  const files = new Map(entries.map(entry => [entry.name,entry]));
  if (files.size !== entries.length || entries.some(entry => /^_xmlsignatures\//iu.test(entry.name))) {
    throw new Error('Ambiguous or signed chart workbook');
  }
  /** @param part - Required workbook part. @returns Original archive entry. */
  function file(part: PartName) {
    const entry = files.get(toZipPath(part));
    if (!entry) throw new Error('Missing workbook part');
    return entry;
  }
  const decoder = new TextDecoder('utf-8',{fatal:true});
  /** @param part - Required XML part. @returns Decoded XML. */
  const xml = (part: PartName) => decoder.decode(file(part).data);
  /** @param owner - Source part. @param type - Relationship role. @param id - Sheet ID. @returns Local target. */
  function target(owner: PartName | typeof PACKAGE_ROOT, type: string, id?: string) {
    const rels = parseRels(xml(owner === PACKAGE_ROOT ? partName('/_rels/.rels') : relsPartNameFor(owner))).items.filter(r => r.type === NS.officeDocRels + '/' + type &&
      (id === undefined || r.id === id));
    if (rels.length !== 1 || rels[0]!.targetMode === 'External') throw new Error('Unresolved workbook relationship');
    return resolveTarget(owner,rels[0]!.target);
  }
  const book = target(PACKAGE_ROOT,'officeDocument');
  const root = parseXml(xml(book)).root;
  const spreadsheet = workbookNamespace(root);
  const sheets = firstChildElement(root,qname('','sheets',spreadsheet));
  const matches = sheets && allChildElements(sheets,qname('','sheet',spreadsheet))
    .filter(node => getAttrValue(node,qname('','name','')) === sheet);
  const id = matches?.length === 1 && getAttrValue(matches[0]!,qname('r','id',NS.officeDocRels));
  if (!id) throw new Error('Missing or ambiguous chart sheet');
  const path = target(book,'worksheet',id);
  const doc = parseXml(xml(path));
  if (!editWorksheet(doc.root,cells,spreadsheet)) return bytes;
  file(path).data = new TextEncoder().encode(serializeXml(doc));
  return writeZip(entries);
}
