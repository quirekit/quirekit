import { firstChildElement, type XmlElement } from '../xml/index.ts';
import { definitionId } from './families.ts';
import { createPoint } from './model.ts';
import { validateLabel } from './labels.ts';
import { outline } from './tree.ts';
import type { SmartArtEdit } from './types.ts';
import { dgm, get, identity, put } from './xml.ts';

/** @param list - Native container. @param entries - New points or edges. */
export function append(list: XmlElement, ...entries: XmlElement[]): void {
  const end = list.children.findIndex(n => n.kind === 'element' && n.name.localName === 'extLst');
  list.children.splice(end === -1 ? list.children.length : end, 0, ...entries);
}

/**
 * Modify explicit parent edges first. Only release derived layout data once the
 * source hierarchy and the requested move have passed validation.
 * @param tree - Parsed private data model.
 * @param change - Hierarchy operation.
 * @returns Updated outline and the affected id.
 */
export function restructure(tree: ReturnType<typeof outline>, change: Exclude<SmartArtEdit, { op: 'text' | 'replace' }>) {
  const { pointList, edgeList, rootId, links, data, children } = tree;
  if (!tree.canReflow || !edgeList) throw new Error('This diagram supports label changes only.');
  const id = change.op === 'add' ? identity() : change.op === 'reflow' || change.op === 'layout' ? rootId : change.id;
  if (change.op === 'layout') {
    if (change.layout !== 'hierarchy' && tree.nodes.some(n => n.level !== 1 || n.assistant))
      throw new Error('Move all nodes to the top level before changing to a flat layout.');
    const settings = tree.doc && firstChildElement(tree.doc, dgm('prSet'));
    if (!settings) throw new Error('Missing SmartArt settings.');
    put(settings, 'loTypeId', definitionId(change.layout));
  }
  if (change.op === 'move' || change.op === 'remove') {
    if (!data.has(id)) throw new Error('Unknown SmartArt point.');
    const list = children.get(get(links.get(id), 'srcId'))!;
    list.splice(list.indexOf(id), 1);
  }
  if (change.op === 'remove') {
    if (data.size < 2 || children.get(id)?.length) throw new Error('Only a leaf can be removed. Keep at least one point.');
    data.delete(id);
    links.delete(id);
  }
  if (change.op === 'add' || change.op === 'move') {
    const parent = change.parent ?? rootId;
    if (parent !== rootId && tree.family !== 'hierarchy') throw new Error('Choose a hierarchy to add children.');
    if (parent !== rootId && !data.has(parent)) throw new Error('Unknown SmartArt parent.');
    for (let ancestor = parent; ancestor !== rootId; ancestor = get(links.get(ancestor), 'srcId')) {
      if (ancestor === id) throw new Error('Cannot move a point inside its own subtree.');
    }
    const siblings = children.get(parent) ?? [];
    const index = change.position === undefined ? siblings.length : change.position - 1;
    if (!Number.isInteger(index) || index < 0 || index > siblings.length) throw new RangeError('Choose a valid sibling position.');
    siblings.splice(index, 0, id);
    children.set(parent, siblings);
    if (change.op === 'add') {
      validateLabel(change.text);
      const { point, par, sib, link } = createPoint(id, change.text);
      data.set(id, point);
      append(pointList, point, par, sib);
      links.set(id, link);
      append(edgeList, link);
    }
    put(links.get(id)!, 'srcId', parent);
  }
  // Keep actual content, formatting, extension elements and connection identities.
  const keptEdges = new Set(links.values());
  const transitions = new Set([...keptEdges].flatMap(edge => [get(edge, 'parTransId'), get(edge, 'sibTransId')]));
  pointList.children = pointList.children.filter(p => {
    if (p.kind !== 'element' || p.name.namespaceURI !== dgm('pt').namespaceURI || p.name.localName !== 'pt') return true;
    const key = get(p, 'modelId');
    return key === rootId || data.has(key) || transitions.has(key);
  });
  edgeList.children = edgeList.children.filter(e => e.kind !== 'element' || e.name.localName !== 'cxn' ||
    e.name.namespaceURI !== dgm('cxn').namespaceURI || keptEdges.has(e));
  for (const group of children.values()) group.forEach((key, i) => put(links.get(key)!, 'srcOrd', String(i)));
  const updated = outline(tree.root);
  if (!updated.canReflow) throw new Error('Result would exceed the supported SmartArt depth or size.');
  return { updated, id };
}
