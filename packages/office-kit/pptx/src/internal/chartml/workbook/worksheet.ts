import { NS, allChildElements, attr, childElements, elem, firstChildElement, getAttrValue, qname, qnameEquals,
  text, walkElements, type XmlElement } from '../../xml/index.ts';
import { address, area, position } from './address.ts';
import type { Area, Update } from './types.ts';

const standard = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const early = new Set([
  'http://schemas.openxmlformats.org/spreadsheetml/2006/5/main',
  'http://schemas.openxmlformats.org/spreadsheetml/2006/7/main',
]);

/** @param root - Workbook root. @returns A known SpreadsheetML namespace. */
export function workbookNamespace(root: XmlElement) {
  const uri = root.name.namespaceURI;
  if (root.name.localName !== 'workbook' || (uri !== standard && !early.has(uri))) throw new Error('Unsupported workbook');
  return uri;
}

/** @param name - Unqualified attribute. @returns Its XML name. */
const field = (name: string) => qname('',name,'');
/** @param node - Worksheet element. @param name - Field name. @returns Attribute value or an empty string. */
const read = (node: XmlElement, name: string) => getAttrValue(node,field(name)) ?? '';

/** @param root - Worksheet. @returns Regions owned by merged cells, shared or array formulas. */
function protectedAreas(root: XmlElement) {
  const result: Area[] = [];
  walkElements(root,node => {
    if (node.name.namespaceURI !== root.name.namespaceURI) return;
    const kind = node.name.localName;
    if (kind === 'sheetProtection' || kind === 'protectedRanges') throw new Error('Protected chart worksheet');
    if (kind === 'mergeCell' || (kind === 'f' && read(node,'ref'))) result.push(area(read(node,'ref')));
  });
  return result;
}

/**
 * Preserve the cell itself (including style), and keep shared strings for all other consumers.
 * @param cell - Detached worksheet cell.
 * @param edit - Final data and chart ownership.
 * @param ranges - Regions not safely writable by a single-cell operation.
 * @returns Whether the cell changed.
 */
function writeValue(cell: XmlElement, edit: Update, ranges: Area[]) {
  const {value,row,col} = edit;
  const spreadsheet = cell.name.namespaceURI;
  /** @param local - Cell child. @returns Name in the native worksheet namespace. */
  const name = (local: string) => qname(cell.name.prefix,local,spreadsheet);
  const parts = childElements(cell);
  const calculated = firstChildElement(cell,name('f'));
  // Some producers cache e.g. "001" while the sheet still stores 1. An
  // explicitly textual channel must retain leading zeroes after an edit.
  const textNumber = typeof value === 'string' && /^0\d+$/u.test(value) && !calculated &&
    ['', 'n'].includes(read(cell,'t')) && !!firstChildElement(cell,name('v'));
  if (!edit.changed && !textNumber) return false;
  if (calculated || read(cell,'cm') || read(cell,'vm') ||
      parts.some(p => p.name.namespaceURI !== spreadsheet || !['v','is','extLst'].includes(p.name.localName)) ||
      ranges.some(({first,last}) => row>=first.row && row<=last.row && col>=first.col && col<=last.col)) {
    throw new Error('Chart targets a protected or calculated cell');
  }
  if (edit.fresh && parts.some(p => p.name.localName !== 'extLst')) throw new Error('Chart would overwrite unrelated data');
  cell.attrs = cell.attrs.filter(a => !qnameEquals(a.name,field('t')));
  cell.children = cell.children.filter(n => n.kind !== 'element' || n.name.localName === 'extLst');
  if (typeof value === 'number') cell.children.unshift(elem(name('v'),{children:[text(String(value))]}));
  if (typeof value === 'string') {
    if (value.length > 32767 || /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/u.test(value)) throw new Error('Invalid worksheet text');
    cell.attrs.push(attr(field('t'),'inlineStr'));
    const attrs = value.trim() === value ? [] : [attr(qname('xml','space',NS.xml),'preserve')];
    const escaped = value.replace(/_(?=x[\dA-Fa-f]{4}_)/gu,'_x005F_');
    cell.children.unshift(elem(name('is'),{children:[elem(name('t'),{attrs,children:[text(escaped)]})]}));
  }
  return true;
}

/**
 * @param parent - Worksheet row or sheet data.
 * @param kind - Row or cell.
 * @param ref - Native address.
 * @param id - Numeric order.
 * @param index - Original and newly inserted siblings.
 * @returns Existing element or an ordered insertion before trailing extension data.
 */
function ensure(parent: XmlElement, kind: 'row'|'c', ref: string, id: number, index: Map<number,XmlElement>) {
  const prior = index.get(id);
  if (prior) return prior;
  const node = elem(qname(parent.name.prefix,kind,parent.name.namespaceURI),{attrs:[attr(field('r'),ref)]});
  // Appending points to a series must not rescan the whole sheet per row.
  const last = parent.children.at(-1);
  /** @param item - Existing row or cell. @returns Sort position on this axis. */
  const order = (item: XmlElement) => kind === 'row' ? Number(read(item,'r')) : position(read(item,'r')).col;
  const append = last?.kind === 'element' && last.name.localName === kind && order(last) < id;
  const next = append ? -1 : parent.children.findIndex(c => c.kind === 'element' &&
    (c.name.localName !== kind || order(c) > id));
  if (next === -1) parent.children.push(node);
  else parent.children.splice(next,0,node);
  index.set(id,node);
  return node;
}

/**
 * @param root - Detached worksheet.
 * @param updates - Bounded channel edits indexed by address.
 * @param spreadsheet - Namespace of the source workbook.
 * @returns True if the sheet needs serialization.
 */
export function editWorksheet(root: XmlElement, updates: Map<string,Update>, spreadsheet: string) {
  /** @param name - Worksheet element. @returns Native qualified name. */
  const tag = (name: string) => qname('',name,spreadsheet);
  const blocks = allChildElements(root,tag('sheetData'));
  const sheet = blocks.length === 1 && blocks[0];
  if (!sheet || !qnameEquals(root.name,tag('worksheet'))) throw new Error('Invalid worksheet');
  const ranges = protectedAreas(root);
  const dimension = firstChildElement(root,tag('dimension'));
  const bounds = dimension && area(read(dimension,'ref'));
  const rows = new Map<number,XmlElement>();
  const columns = new Map<number,Map<number,XmlElement>>();
  const needed = new Set([...updates.values()].map(item => item.row));
  let previous = 0;
  for (const row of allChildElements(sheet,tag('row'))) {
    const id = Number(read(row,'r'));
    if (!Number.isInteger(id) || id<=previous) throw new Error('Ambiguous worksheet row');
    previous = id;
    rows.set(id,row);
    if (!needed.has(id)) continue;
    const cells = new Map<number,XmlElement>();
    let left = 0;
    for (const cell of allChildElements(row,tag('c'))) {
      const pos = position(read(cell,'r'));
      if (pos.row!==id || pos.col<=left) throw new Error('Ambiguous worksheet column');
      left = pos.col;
      cells.set(left,cell);
    }
    columns.set(id,cells);
  }
  let dirty = false;
  if (ranges.length * updates.size > 5000000) throw new Error('Too many protected cell intersections');
  for (const [ref,edit] of updates) {
    const cells = columns.get(edit.row) ?? new Map<number,XmlElement>();
    if (!cells.has(edit.col) && (!edit.changed || edit.value === null)) continue;
    columns.set(edit.row,cells);
    const row = ensure(sheet,'row',String(edit.row),edit.row,rows);
    if (!cells.has(edit.col)) row.attrs = row.attrs.filter(a => !qnameEquals(a.name,field('spans')));
    const cell = ensure(row,'c',ref,edit.col,cells);
    if (!writeValue(cell,edit,ranges)) continue;
    dirty = true;
    if (bounds) {
      bounds.first = {row:Math.min(bounds.first.row,edit.row),col:Math.min(bounds.first.col,edit.col)};
      bounds.last = {row:Math.max(bounds.last.row,edit.row),col:Math.max(bounds.last.col,edit.col)};
    }
  }
  if (dirty && dimension && bounds) {
    const ref = address(bounds.first) + ':' + address(bounds.last);
    dimension.attrs = dimension.attrs.map(a => qnameEquals(a.name,field('ref')) ? attr(a.name,ref) : a);
  }
  return dirty;
}
