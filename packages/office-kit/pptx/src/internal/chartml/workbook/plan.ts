import { NS, allChildElements, childElements, firstChildElement, getAttrValue, qname, text, textContent, type XmlElement } from '../../xml/index.ts';
import { address, area, at, checked, length } from './address.ts';
import type { Source, Update } from './types.ts';

/** @param name - DrawingML local name. @returns Chart name. */
const tag = (name: string) => qname('c',name,NS.chart);
/** @param parent - Container. @param name - Local name. @returns Its chart child. */
const child = (parent: XmlElement, name: string) => firstChildElement(parent,tag(name));

/** @param ref - A native data reference. @returns A single local worksheet range and its cache. */
function source(ref: XmlElement): Source {
  const formula = child(ref,'f');
  const match = formula && /^('(?:[^']|'')+'|[^'!\[\]:]+)!(.+)$/u.exec(textContent(formula));
  if (!match || !formula || /[\[\]:]/u.test(match[1]!)) throw new Error('Unsupported chart workbook formula');
  const token = match[1]!;
  const sheet = token.startsWith("'") ? token.slice(1,-1).replaceAll("''","'") : token;
  const numeric = ref.name.localName === 'numRef';
  const cache = child(ref, numeric ? 'numCache' : 'strCache') ?? child(ref,'multiLvlStrCache');
  const points: Source['points'] = new Map();
  if (cache) for (const point of allChildElements(child(cache,'lvl') ?? cache,tag('pt'))) {
    const index = Number(getAttrValue(point,qname('','idx','')) ?? NaN);
    const v = child(point,'v');
    if (!v || !Number.isSafeInteger(index) || index < 0 || points.has(index)) throw new Error('Invalid chart point');
    const value = textContent(v);
    points.set(index,numeric && value !== '' ? Number(value) : value);
  }
  return {formula, token, sheet, area:area(match[2]!), points};
}

/** @param root - Chart space. @returns References in the native series order, excluding titles and error bars. */
function sources(root: XmlElement) {
  const chart = child(root,'chart');
  const plot = chart && child(chart,'plotArea');
  const result = new Map<string,Source>();
  if (!plot) throw new Error('Missing chart plot');
  const series = childElements(plot).flatMap(group => allChildElements(group,tag('ser')));
  series.forEach((element,index) => {
    for (const name of ['tx','cat','val','xVal','yVal','bubbleSize']) {
      const channel = child(element,name);
      if (!channel) continue;
      const ref = child(channel,'strRef') ?? child(channel,'numRef') ?? child(channel,'multiLvlStrRef');
      if (ref) result.set(index + '/' + name,source(ref));
    }
  });
  return result;
}

/**
 * Bind the new cache to the original channel addresses before touching package bytes.
 * Newly inserted columns can only use an unambiguous translation of the regular grid.
 * @param original - Chart as read from disk.
 * @param edited - Detached chart with generated ranges.
 * @returns Worksheet name and non-conflicting cell updates.
 */
export function planWorkbook(original: XmlElement, edited: XmlElement) {
  const before = sources(original);
  const after = sources(edited);
  // A type conversion can repurpose the same cells under different channel names.
  // Only the first X column and the shared category column are interchangeable.
  for (const key of after.keys()) {
    if (before.has(key)) continue;
    const other = key.replace(/\/(?:yVal|val)$/u, name => name === '/val' ? '/yVal' : '/val')
      .replace(/^0\/(?:cat|xVal)$/u, name => name === '0/cat' ? '0/xVal' : '0/cat');
    const matching = before.get(other);
    if (matching) before.set(key,matching);
  }
  const base = before.values().next().value;
  const cells = new Map<string,Update>();
  if (!base && after.size) throw new Error('No workbook origin for chart');
  const offsets = new Set<string>();
  for (const [key,prev] of before) {
    if (prev.sheet !== base!.sheet) throw new Error('Chart spans multiple worksheets');
    const next = after.get(key);
    if (next) offsets.add([prev.area.first.row-next.area.first.row,prev.area.first.col-next.area.first.col].join(','));
  }
  const [rowOffset = 0,colOffset = 0] = offsets.values().next().value?.split(',').map(Number) ?? [];
  let count = 0;
  for (const [key,next] of after) {
    const prev = before.get(key);
    const start = next.area.first;
    const end = next.area.last;
    if (start.row !== end.row && start.col !== end.col) {
      // Immutable multi-level category blocks retain their native references.
      if (!prev || !key.endsWith('/cat') || end.row-start.row !== prev.area.last.row-prev.area.first.row ||
          end.col-start.col !== prev.area.last.col-prev.area.first.col) throw new Error('Unsupported category range');
      next.formula.children = [text(textContent(prev.formula))];
      continue;
    }
    if (!prev && offsets.size !== 1) throw new Error('Ambiguous chart column placement');
    const first = prev?.area.first ?? checked({row:start.row + rowOffset, col:start.col + colOffset});
    const span = prev?.area ?? {first, last:first};
    const n = length(next.area);
    const old = prev ? length(span) : 0;
    count += n;
    if (count > 500000 || [...next.points.keys()].some(i => i >= n)) throw new Error('Invalid chart source extent');
    const last = at(span,n-1);
    const range = address(first,true) + (n > 1 ? ':' + address(last,true) : '');
    next.formula.children = [text(prev && old === n ? textContent(prev.formula) : base!.token + '!' + range)];
    // Shared category and X references may occur repeatedly. No series may
    // silently win a conflict with another series that still needs the old value.
    for (let i=0;i<n;i++) {
      const pos = at(span,i);
      const ref = address(pos);
      const value = next.points.get(i) ?? null;
      const existing = cells.get(ref);
      if ((existing && existing.value !== value) || (typeof value === 'number' && !Number.isFinite(value))) {
        throw new Error('Inconsistent chart workbook values');
      }
      cells.set(ref,{...pos,value,fresh: (existing?.fresh ?? true) && i >= old,
        changed: existing?.changed || i >= old || value !== (prev?.points.get(i) ?? null)});
    }
  }
  return {sheet:base?.sheet, cells};
}
