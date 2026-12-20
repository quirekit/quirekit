import { allChildElements, firstChildElement, type XmlElement } from '../xml/index.ts';
import { familyOf } from './families.ts';
import type { SmartArtNode } from './types.ts';
import { dgm, get, label } from './xml.ts';

/**
 * Build a bounded outline from parOf edges. Presentation copies and connector
 * points are not user content. Ambiguous or disconnected trees are text-only.
 * @param root - Diagram data model.
 * @returns Source records and their outline, in sibling order.
 */
export function outline(root: XmlElement) {
  const pointList = firstChildElement(root, dgm('ptLst'));
  const edgeList = firstChildElement(root, dgm('cxnLst'));
  if (!pointList) throw new Error('Missing diagram points.');
  const points = allChildElements(pointList, dgm('pt'));
  const edges = edgeList ? allChildElements(edgeList, dgm('cxn')) : [];
  if (points.length > 20000 || edges.length > 50000) throw new Error('Diagram exceeds the supported size.');
  const ids = new Set(points.map(p => get(p, 'modelId')));
  if (ids.has('') || ids.size !== points.length) throw new Error('Missing or duplicate diagram point ids.');
  const documents = points.filter(p => get(p, 'type') === 'doc');
  const doc = documents[0], rootId = get(doc, 'modelId');
  const layout = get(doc && firstChildElement(doc, dgm('prSet')), 'loTypeId').split('/').at(-1) ?? '';
  const data = new Map(points.filter(p => ['', 'node', 'asst'].includes(get(p, 'type'))).map(p => [get(p, 'modelId'), p]));
  const links = new Map<string, XmlElement>();
  const children = new Map<string, string[]>();
  let valid = documents.length === 1 && !!edgeList && data.size > 0 && data.size <= 512 &&
    points.every(p => ['', 'node', 'asst', 'doc', 'pres', 'parTrans', 'sibTrans'].includes(get(p, 'type')));
  for (const edge of edges) {
    const type = get(edge, 'type');
    if (type === 'presOf' || type === 'presParOf') continue;
    if (type && type !== 'parOf') { valid = false; continue; }
    const id = get(edge, 'destId'), parent = get(edge, 'srcId');
    if (links.has(id) || !data.has(id) || (rootId !== parent && !data.has(parent))) valid = false;
    links.set(id, edge);
    const group = children.get(parent) ?? [];
    group.push(id);
    children.set(parent, group);
  }
  const nodes: SmartArtNode[] = [];
  const seen = new Set<string>();
  /** @param parent - Parent id. @param level - Depth of its children. */
  function visit(parent: string, level: number): void {
    if (level > 32) { valid = false; return; }
    const siblings = children.get(parent) ?? [];
    siblings.sort((a, b) => Number(get(links.get(a), 'srcOrd')) - Number(get(links.get(b), 'srcOrd')));
    siblings.forEach((id, index) => {
      const point = data.get(id);
      if (!point || seen.has(id)) { valid = false; return; }
      seen.add(id);
      nodes.push({ id, parent: parent === rootId ? null : parent, level, position: index + 1,
        text: label(point), assistant: get(point, 'type') === 'asst' });
      visit(id, level + 1);
    });
  }
  visit(rootId, 1);
  if (seen.size !== data.size) valid = false;
  for (const [id, point] of data) {
    if (!seen.has(id)) nodes.push({ id, parent: null, position: nodes.length + 1, level: 1, text: label(point), assistant: get(point, 'type') === 'asst' });
  }
  const family = familyOf(layout);
  const canReflow = valid && !!family && (family === 'hierarchy' || nodes.every(n => n.level === 1 && !n.assistant));
  return { root, doc, rootId, pointList, edgeList, points, edges, data, links, children, nodes, family, layout, canReflow, valid };
}
